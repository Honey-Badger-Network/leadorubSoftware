const METRICS = ['countCalls', 'countContacts', 'realConversations', 'uniqueTransfers', 'totalCost', 'countLeads', 'countTargets', 'countHolds', 'holdAmount']

const CALL_COST_KOPECKS = 170

function normalizeName(value) {
    return typeof value === 'string' && value.trim() ? value.trim() : 'Без названия'
}

function aggregateBases(calls = [], leads = [], snapshots = []) {
    const bases = new Map()
    const getBase = name => {
        name = normalizeName(name)
        if (!bases.has(name)) bases.set(name, {
            name, ...Object.fromEntries(METRICS.map(key => [key, 0])), phones: [], leads: [],
            _contactPhones: new Set()
        })
        return bases.get(name)
    }
    for (const row of snapshots) {
        const base = getBase(row.name)
        base.countCalls += Number(row.countCalls) || 0
        base.realConversations += Number(row.realConversations) || 0
        for (const phone of row.phones || []) {
            const normalized = normalizePhone(phone)
            if (normalized) base._contactPhones.add(normalized)
        }
    }
    for (const call of calls) {
        const project = call.call_project ?? call.project
        const base = getBase(typeof project === 'object' && project ? project.name : project)
        base.countCalls++
        if (call.duration > 0 || call.talk_duration > 0) base.realConversations++
        const phone = normalizePhone(call.phone ?? call.number)
        if (phone) base._contactPhones.add(phone)
    }
    for (const lead of leads) {
        const base = getBase(lead.leadProject)
        base.countLeads++
        base.countTargets += lead.statusOKK === true ? 1 : 0
        if (lead.isUniquePhone === true) base.uniqueTransfers++
        const holds = Number(lead.countHold)
        base.countHolds += Number.isFinite(holds) ? holds : 0
        base.holdAmount += Math.max(0, Number(lead.price) || 0)
        const phone = normalizePhone(lead.phone)
        if (phone) {
            base._contactPhones.add(phone)
            base.phones.push(String(lead.phone))
        }
        base.leads.push(lead)
    }
    return [...bases.values()].map(base => {
        // Calculate from the final call count for both fresh calls and saved daily snapshots.
        base.totalCost = Math.round(base.countCalls * CALL_COST_KOPECKS) / 100
        base.countContacts = base._contactPhones.size
        delete base._contactPhones
        base.costPerTarget = base.countTargets ? base.totalCost / base.countTargets : 0
        base.costPerHold = base.countHolds ? base.totalCost / base.countHolds : 0
        base.leadsByOutcome = classifyLeads(base.leads)
        return base
    }).sort((a, b) => b.countLeads - a.countLeads || b.countCalls - a.countCalls || a.name.localeCompare(b.name))
}

function normalizePhone(value) {
    return String(value || '').replace(/\D/g, '')
}

function classifyLeads(leads) {
    const groups = { inProgress: [], callback: [], closedWithoutHold: [], noBrokerFeedback: [] }
    for (const lead of leads) {
        if (lead.statusOKK !== true || Number(lead.countHold) > 0) continue
        const text = `${lead.commentOKK || ''} ${lead.residenceStatus || ''}`.toLowerCase()
        if (/нет обратн|не ответил брокер|нет ответа брокер|без обратной связи/.test(text)) groups.noBrokerFeedback.push(lead)
        else if (/перезвон|перезв|повторн.*звон|callback/.test(text)) groups.callback.push(lead)
        else if (/заверш|отказ|не актуал|не заинтерес|закрыт/.test(text) || ['refused', 'invalid'].includes(lead.residenceStatus)) groups.closedWithoutHold.push(lead)
        else groups.inProgress.push(lead)
    }
    return groups
}

function isValidPeriod(gte, lte) {
    const valid = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
        && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value
    return valid(gte) && valid(lte) && gte <= lte
}

module.exports = { aggregateBases, isValidPeriod }

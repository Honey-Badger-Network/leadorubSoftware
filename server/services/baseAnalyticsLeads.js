const LeadSource = require('../models/leadSourceModel')
const Hold = require('../models/holdModel')
const Users = require('../models/usersModel')

const countedStatuses = new Set(['hold', 'confirmed', 'refused'])

async function loadBaseAnalyticsLeads(gte, lte = gte, userName) {
    const filter = { date: { $gte: gte, $lte: lte } }
    if (typeof userName === 'string' && userName.trim()) {
        const users = await Users.find({ name: userName.trim() }).select('_id').lean()
        if (!users.length) return []
        filter.lidorub = { $in: users.map(user => user._id) }
    }

    const leads = await LeadSource.find(filter)
        .select('date phone leadProject lidorub statusOKK commentOKK isUnique')
        .populate('lidorub', 'name')
        .lean()
    if (!leads.length) return []

    const holds = await Hold.find({ lead: { $in: leads.map(lead => lead._id) } })
        .select('lead residenceStatus price')
        .sort({ startedAt: -1, _id: -1 })
        .lean()
    const holdsByLead = new Map()
    for (const hold of holds) {
        const key = String(hold.lead)
        if (!holdsByLead.has(key)) {
            holdsByLead.set(key, {
                latestStatus: hold.residenceStatus, latestCountedStatus: null, countHold: 0, price: 0
            })
        }
        if (!countedStatuses.has(hold.residenceStatus)) continue
        const totals = holdsByLead.get(key)
        totals.latestCountedStatus ??= hold.residenceStatus
        totals.countHold++
        const price = Number(hold.price)
        if (Number.isFinite(price)) totals.price += price
    }

    return leads.map(lead => {
        const holds = holdsByLead.get(String(lead._id))
        return {
            _id: lead._id,
            date: lead.date,
            phone: lead.phone,
            leadProject: lead.leadProject,
            userName: lead.lidorub?.name ?? '',
            statusOKK: lead.statusOKK,
            commentOKK: lead.commentOKK,
            isUniquePhone: lead.isUnique,
            countHold: holds?.countHold ?? 0,
            price: holds?.price ?? 0,
            residenceStatus: holds?.latestCountedStatus ?? holds?.latestStatus
        }
    })
}

module.exports = { loadBaseAnalyticsLeads }

const dayjs = require('dayjs')
const cron = require('node-cron')
const LeadSource = require('../models/leadSourceModel')
const Hold = require('../models/holdModel')
const usersModel = require('../models/usersModel')
const { getLeadsToOneDay, getLeadTimeline, getLeadAudioUrls } = require('../services/skorozvonService')
const { getSpeedCallsDataLeads } = require('../services/speedCallsService')
const { getResidenceLeads } = require('../services/residenceService')

let running = false

function normalizedPhone(value) {
    return String(value || '').replace(/\D/g, '')
}

function normalizedDate(value, fallback) {
    if (value instanceof Date && !Number.isNaN(value.getTime())) return dayjs(value).format('YYYY-MM-DD')
    const raw = String(value || '').trim()
    if (!raw) return fallback
    const direct = dayjs(raw)
    if (direct.isValid()) return direct.format('YYYY-MM-DD')
    const european = raw.match(/^(\d{2})\.(\d{2})\.(\d{4})$/)
    if (european) return `${european[3]}-${european[2]}-${european[1]}`
    const timestamp = Number(raw)
    if (Number.isFinite(timestamp) && timestamp > 0) return dayjs(timestamp).format('YYYY-MM-DD')
    return fallback
}

function resolveSkorozvonProject(timeline) {
    if (timeline?.leadProject) return timeline.leadProject
    const historyProject = (timeline?.leadPhoneInfo || []).find(item => item.project)
    if (historyProject?.project) return historyProject.project
    const lastHistoryItem = timeline?.leadPhoneInfo?.at(-1)
    return lastHistoryItem?.direction === 'in' ? 'Входящие' : 'создан лид сам (без базы)'
}

async function getPreviousPhoneInfo(phone, date, lidorub, rankName) {
    const previous = await LeadSource.findOne({ phone, lidorub: lidorub || null, date: { $lt: date } }).sort({ date: -1 }).lean()
    if (!previous) return {
        isUnique: true,
        lastPhoneCalled: 'first',
        uniqueState: 'первый лид в базе',
        leadSalaryPrice: rankName === 'holdorub' ? 500 : 250
    }

    const monthDiff = dayjs().diff(dayjs(previous.date), 'month')
    let uniqueState
    if (monthDiff > 6) uniqueState = 'Больше полугода'
    else if (monthDiff >= 2) uniqueState = 'Между 2 и 6 месяцами'
    else uniqueState = 'Менее 2 месяцев'

    return {
        isUnique: false,
        lastPhoneCalled: previous.date,
        uniqueState,
        leadSalaryPrice: rankName === 'holdorub' ? 500
            : monthDiff > 6 ? 250
                : monthDiff >= 2 ? 100 : 0
    }
}

async function upsertLeadSource(source, rankName) {
    const phone = normalizedPhone(source.phone)
    if (!phone || !source.date) return null
    const existing = await LeadSource.findOne({ phone, date: source.date })
    if (existing?.isEdited === true) return existing

    const uniqueInfo = await getPreviousPhoneInfo(phone, source.date, source.lidorub, rankName)
    const data = {
        ...source,
        phone,
        ...uniqueInfo,
        leadProject: source.leadProject || existing?.leadProject || '',
        isEdited: existing?.isEdited || false
    }
    if (existing) {
        return LeadSource.findOneAndUpdate(
            { _id: existing._id, isEdited: { $ne: true } },
            { $set: data },
            { new: true }
        )
    }

    try {
        return await LeadSource.findOneAndUpdate(
            { phone, date: source.date },
            { $set: data },
            { upsert: true, new: true, setDefaultsOnInsert: true }
        )
    } catch (error) {
        if (error.code !== 11000) throw error
        const racedLead = await LeadSource.findOne({ phone, date: source.date })
        if (!racedLead || racedLead.isEdited === true) return racedLead
        return LeadSource.findOneAndUpdate(
            { _id: racedLead._id, isEdited: { $ne: true } },
            { $set: data },
            { new: true }
        )
    }
}

async function updateLeads(gte, lte) {
    const [skorozvonLeads, speedCallsResponse, users] = await Promise.all([
        getLeadsToOneDay(gte, lte),
        getSpeedCallsDataLeads(gte, lte),
        usersModel.find().lean()
    ])
    let saved = 0

    for (const transfer of Array.isArray(skorozvonLeads) ? skorozvonLeads : []) {
        const timeline = await getLeadTimeline(transfer)
        if (!timeline) continue
        const phone = normalizedPhone(transfer.number)
        const date = normalizedDate(transfer.date, gte)
        const user = users.find(item => item.name === timeline.userName)
        const audioUrls = await getLeadAudioUrls(transfer)
        const lead = await upsertLeadSource({
            date,
            time: transfer.time || timeline.leadTime || '',
            phone,
            platformName: 'skorozvon',
            lidorub: user?._id || null,
            audioUrls: Array.isArray(audioUrls) ? audioUrls : [],
            statusOKK: false,
            commentOKK: '',
            leadSalaryPrice: 0,
            isEdited: false,
            lastPhoneCalled: '',
            leadProject: resolveSkorozvonProject(timeline),
            uniqueState: ''
        }, user?.rankName)
        if (lead) saved++
    }

    const speedLeads = Array.isArray(speedCallsResponse?.items) ? speedCallsResponse.items : []
    for (const item of speedLeads) {
        const user = users.find(candidate => candidate.email === item.lidorub)
        const lead = await upsertLeadSource({
            date: normalizedDate(item.date, gte),
            time: item.time || '',
            phone: item.phone,
            platformName: 'speedCalls',
            lidorub: user?._id || null,
            audioUrls: Array.isArray(item.audioArray) ? item.audioArray : [],
            statusOKK: false,
            commentOKK: '',
            leadSalaryPrice: 0,
            isEdited: false,
            lastPhoneCalled: '',
            leadProject: item.project || '',
            uniqueState: ''
        }, user?.rankName)
        if (lead) saved++
    }
    return saved
}

async function updateHolds(gte, lte) {
    const reconciled = await reconcilePreviousDayHolds(lte)
    const leads = await LeadSource.find({ date: { $gte: gte, $lte: lte } }).select('_id phone lidorub').lean()
    if (!leads.length) {
        console.log('updateHolds: за период нет лидов leadSourceModel', { gte, lte })
        return { updated: 0, reconciled }
    }
    const residenceResponse = await getResidenceLeads(gte, lte, { strict: true })
    const residenceRecords = Array.isArray(residenceResponse?.data) ? residenceResponse.data : []
    let saved = 0
    for (const lead of leads) {
        const phone = normalizedPhone(lead.phone)
        const matchingRecords = residenceRecords.filter(record => normalizedPhone(record.phone) === phone)
        for (const record of matchingRecords) {
            const startedAt = new Date(record.startedAt)
            if (Number.isNaN(startedAt.getTime())) continue
            const offerName = record.offerId?.name || ''
            const status = record.status || 'created'
            const broker = record.userId?.name || ''
            if (!offerName || !status) continue
            const holdPriceStatuses = new Set(['hold', 'confirmed', 'refused'])
            await Hold.findOneAndUpdate(
                { offerName, residenceStatus: status, phone: lead.phone, broker, startedAt },
                { $set: {
                    offerName,
                    startedAt,
                    phone: lead.phone,
                    broker,
                    residenceStatus: status,
                    price: holdPriceStatuses.has(status) ? Number(record.price?.offer) || 0 : 0,
                    lead: lead._id,
                    lidorub: lead.lidorub || null
                } },
                { upsert: true, new: true, setDefaultsOnInsert: true }
            )
            saved++
        }
    }
    return { updated: saved, reconciled }
}

async function reconcilePreviousDayHolds(today) {
    const previousDate = dayjs(today).subtract(7, 'day').format('YYYY-MM-DD')
    const oldLeads = await LeadSource.find({ date: previousDate }).select('_id phone lidorub').lean()
    if (!oldLeads.length) return 0

    const residenceResponse = await getResidenceLeads(previousDate, today, { strict: true })
    const residenceRecords = Array.isArray(residenceResponse?.data) ? residenceResponse.data : []
    let created = 0

    for (const lead of oldLeads) {
        const sourcePhone = normalizedPhone(lead.phone)
        const generatedPhone = `${sourcePhone} MS`
        const matchingRecords = residenceRecords.filter(record => normalizedPhone(record.phone) === sourcePhone)

        for (const record of matchingRecords) {
            const offerName = record.offerId?.name || ''
            const status = record.status || 'created'
            const broker = record.userId?.name || ''
            const startedAt = new Date(record.startedAt)
            if (!offerName || !status || Number.isNaN(startedAt.getTime())) continue

            const alreadyExists = await Hold.exists({
                offerName,
                residenceStatus: status,
                phone: sourcePhone,
                broker,
                startedAt
            })
            if (alreadyExists) continue

            const holdPriceStatuses = new Set(['hold', 'confirmed', 'refused'])
            await Hold.findOneAndUpdate(
                { offerName, residenceStatus: status, phone: generatedPhone, broker, startedAt },
                { $setOnInsert: {
                    offerName,
                    startedAt,
                    phone: generatedPhone,
                    broker,
                    residenceStatus: status,
                    price: holdPriceStatuses.has(status) ? Number(record.price?.offer) || 0 : 0,
                    lead: lead._id,
                    lidorub: lead.lidorub || null,
                    isAfterSync: true
                } },
                { upsert: true, new: true, setDefaultsOnInsert: true }
            )
            created++
        }
    }
    return created
}

async function runSourceHoldSync(date = new Date()) {
    if (running) return { skipped: 'already-running' }
    running = true
    try {
        const today = dayjs(date).format('YYYY-MM-DD')
        let leadsSaved = 0
        try {
            leadsSaved = await updateLeads(today, today)
        } catch (error) {
            console.error('Ошибка updateLeads, продолжаю updateHolds:', error.message)
        }
        const holdCounts = await updateHolds(today, today)
        const result = {
            date: today,
            leadsSaved,
            holdsSaved: holdCounts.updated,
            holdsAddedByReconciliation: holdCounts.reconciled
        }
        console.log('Обновление лидов и холдов завершено:', result)
        return result
    } finally {
        running = false
    }
}

function setSourceHoldCrone() {
    runSourceHoldSync().catch(error => console.error('Ошибка крона лидов и холдов:', error.message))
    cron.schedule('*/30 * * * *', () => {
        runSourceHoldSync().catch(error => console.error('Ошибка крона лидов и холдов:', error.message))
    }, { timezone: 'Europe/Moscow' })
}

module.exports = { setSourceHoldCrone, runSourceHoldSync, updateLeads, updateHolds, reconcilePreviousDayHolds, getPreviousPhoneInfo }

const dayjs = require('dayjs')
const cron = require('node-cron')
const LeadSource = require('../models/leadSourceModel')
const Hold = require('../models/holdModel')
const { getResidenceLeads } = require('../services/residenceService')
const { setUsersStatsToDB } = require('./setUsersStats')

const timezone = 'Europe/Moscow'
const holdPriceStatuses = new Set(['hold', 'confirmed', 'refused'])
const pendingSalaryDates = new Set()

function normalizedPhone(value) {
    return String(value || '').replace(/\D/g, '')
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
        if (!sourcePhone) continue
        const generatedPhone = `${sourcePhone} MS`
        const matchingRecords = residenceRecords.filter(record => normalizedPhone(record.phone) === sourcePhone)

        for (const record of matchingRecords) {
            const offerName = record.offerId?.name || ''
            const status = record.status || 'created'
            const broker = record.userId?.name || ''
            if (!record.startedAt) continue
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

            const result = await Hold.updateOne(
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
                { upsert: true }
            )
            if (result.upsertedCount === 1) {
                created++
                // Use the same calendar boundaries as setUsersStatsToDB.
                pendingSalaryDates.add(dayjs(startedAt).format('YYYY-MM-DD'))
            }
        }
    }
    return created
}

async function runHoldReconciliation() {
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(new Date())

    try {
        const holdsAddedByReconciliation = await reconcilePreviousDayHolds(today)
        console.log('Сверка холдов завершена:', { date: today, holdsAddedByReconciliation })
    } finally {
        const updatedDates = []
        for (const date of [...pendingSalaryDates].sort()) {
            try {
                await setUsersStatsToDB(date, date)
                pendingSalaryDates.delete(date)
                updatedDates.push(date)
            } catch (error) {
                console.error(`Не удалось пересчитать зарплатную статистику за ${date}:`, error.message)
            }
        }
        if (updatedDates.length) console.log('Зарплатная статистика после сверки обновлена:', updatedDates)
    }
}

function setHoldReconciliationCron() {
    cron.schedule('0 21 * * *', async () => {
        try {
            await runHoldReconciliation()
        } catch (error) {
            console.error('Ошибка сверки холдов:', error.message)
        }
    }, { timezone, noOverlap: true })
}

module.exports = { setHoldReconciliationCron }

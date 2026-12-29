const dayjs = require('dayjs')
const axios = require('axios')
const mongoose = require('mongoose')
const crone = require('node-cron')
const dotenv = require('dotenv')
const { Router } = require('express');

const transfersModel = require('../models/transfersModel.js')
const LeadSource = require('../models/leadSourceModel')
const Hold = require('../models/holdModel')
const usersModel = require('../models/usersModel')
const { setUsersStatsToDB } = require('../crones/setUsersStats')
const { runSourceHoldSync } = require('../crones/sourceHoldSync')
const { runHoldReconciliation } = require('../crones/holdReconciliation')

const { getUserIdByName } = require('../services/usersService.js')

const router = Router()

function isValidTransferDate(date) {
    return typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) && dayjs(date).format('YYYY-MM-DD') === date
}

router.post('/api/transfers/sync', async (req, res) => {
    const date = req.body?.date
    if (!isValidTransferDate(date)) {
        return res.status(400).json({ msg: 'Укажите дату в формате YYYY-MM-DD' })
    }
    try {
        const result = await runSourceHoldSync(new Date(`${date}T12:00:00`))
        res.json({ msg: `Крон лидов и холдов выполнен за ${date}`, result })
    } catch (error) {
        res.status(500).json({ msg: error.message })
    }
})

router.post('/api/transfers/reconcile', async (req, res) => {
    const date = req.body?.date
    if (!isValidTransferDate(date)) {
        return res.status(400).json({ msg: 'Укажите дату в формате YYYY-MM-DD' })
    }

    try {
        const result = await runHoldReconciliation(date)
        if (result.skipped) return res.status(409).json({ msg: 'Сверка уже выполняется' })

        const { holdsAddedByReconciliation, updatedDates, pendingDates } = result
        const message = [`Сверка за ${date} завершена. Добавлено холдов MS: ${holdsAddedByReconciliation}.`]
        if (updatedDates.length) message.push(`Зарплатная пересчитана за ${updatedDates.join(', ')}.`)
        if (pendingDates.length) message.push(`Пересчёт не завершён за ${pendingDates.join(', ')}.`)
        return res.json({ msg: message.join(' '), result })
    } catch (error) {
        console.error('Ошибка ручной сверки холдов:', error.message)
        return res.status(500).json({ msg: 'Не удалось завершить сверку холдов' })
    }
})

router.get('/api/transfers/leads', async (req, res) => {
    try {
        const { gte, lte, search = '' } = req.query
        const filter = { date: { $gte: gte, $lte: lte } }
        if (req.query.lidorub) filter.lidorub = req.query.lidorub
        if (req.query.statusOKK === 'true') filter.statusOKK = true
        if (req.query.statusOKK === 'false') filter.statusOKK = false
        if (search.trim()) {
            const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
            filter.$or = [{ phone: regex }, { leadProject: regex }]
        }
        const leads = await LeadSource.find(filter).populate('lidorub', 'name rankName').sort({ date: -1, time: -1 }).lean()
        res.json({ leads })
    } catch (error) { res.status(500).json({ msg: error.message }) }
})

router.get('/api/transfers/leads/:id/holds', async (req, res, next) => {
    const { id } = req.params
    if (!mongoose.isObjectIdOrHexString(id)) {
        return res.status(400).json({ msg: 'Некорректный ID лида' })
    }

    try {
        const holds = await Hold.find({ lead: id })
            .select('offerName startedAt broker residenceStatus price isAfterSync')
            .sort({ startedAt: -1 })
            .lean()
        return res.json({ holds })
    } catch (error) {
        return next(error)
    }
})

router.post('/api/transfers/leads/manual', async (req, res) => {
    try {
        const { date, time, phone, lidorub, leadProject, audioUrls = [], statusOKK = false, commentOKK = '', isUnique, lastPhoneCalled, uniqueState, leadSalaryPrice } = req.body || {}
        const normalizedPhone = String(phone || '').replace(/\D/g, '')
        if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date || '')) || !time || !normalizedPhone || !lidorub) {
            return res.status(400).json({ msg: 'Укажите дату, время, телефон и лидоруба' })
        }
        const existing = await LeadSource.findOne({ date, phone: normalizedPhone }).lean()
        if (existing) return res.status(409).json({ msg: 'Лид с таким телефоном и датой уже существует' })
        const user = await usersModel.findById(lidorub).lean()
        if (!user) return res.status(400).json({ msg: 'Лидоруб не найден' })

        const uniqueness = await require('../crones/sourceHoldSync')
            .getPreviousPhoneInfo(normalizedPhone, date, user._id, user.rankName)
        const lead = await LeadSource.create({
            date, time, phone: normalizedPhone, lidorub: user._id, platformName: 'manual',
            audioUrls: Array.isArray(audioUrls) ? audioUrls.filter(value => typeof value === 'string' && value.trim()) : [],
            isUnique: typeof isUnique === 'boolean' ? isUnique : uniqueness.isUnique,
            lastPhoneCalled: lastPhoneCalled || uniqueness.lastPhoneCalled,
            uniqueState: uniqueState || uniqueness.uniqueState,
            leadSalaryPrice: Number.isFinite(Number(leadSalaryPrice)) ? Math.max(0, Number(leadSalaryPrice)) : uniqueness.leadSalaryPrice,
            statusOKK: Boolean(statusOKK), commentOKK: String(commentOKK || ''), isEdited: true,
            leadProject: String(leadProject || '').trim()
        })
        res.status(201).json({ lead })
    } catch (error) { res.status(500).json({ msg: error.message }) }
})

router.get('/api/transfers/holds', async (req, res) => {
    try {
        const { gte, lte, search = '' } = req.query
        const filter = { startedAt: { $gte: new Date(`${gte}T00:00:00`), $lte: new Date(`${lte}T23:59:59.999`) } }
        if (req.query.lidorub) filter.lidorub = req.query.lidorub
        if (req.query.broker) filter.broker = req.query.broker
        if (req.query.residenceStatus) filter.residenceStatus = req.query.residenceStatus
        if (req.query.afterSync === 'true') filter.isAfterSync = true
        if (req.query.afterSync === 'false') filter.isAfterSync = { $ne: true }
        if (search.trim()) {
            const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
            filter.$or = [{ offerName: regex }, { broker: regex }, { residenceStatus: regex }]
        }
        const holds = await Hold.find(filter)
            .populate('lidorub', 'name rankName')
            .populate({ path: 'lead', populate: { path: 'lidorub', select: 'name rankName' } })
            .sort({ startedAt: -1 }).lean()
        res.json({ holds })
    } catch (error) { res.status(500).json({ msg: error.message }) }
})

router.get('/api/transfers/okk-leads', async (req, res) => {
    try {
        const { gte, lte, search = '' } = req.query
        const filter = { date: { $gte: gte, $lte: lte } }
        if (req.query.lidorub) filter.lidorub = req.query.lidorub
        if (req.query.statusOKK === 'true') filter.statusOKK = true
        if (req.query.statusOKK === 'false') filter.statusOKK = false
        if (search.trim()) {
            const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
            filter.$or = [{ phone: regex }, { leadProject: regex }, { commentOKK: regex }]
        }
        const leads = await LeadSource.find(filter).populate('lidorub', 'name rankName').sort({ date: -1, time: -1 }).lean()
        res.json({ leads })
    } catch (error) { res.status(500).json({ msg: error.message }) }
})

router.put('/api/transfers/okk-leads/:id', async (req, res) => {
    try {
        const { lidorubName, leadSalaryPrice, statusOKK, commentOKK, isEdited } = req.body || {}
        const salary = Number(leadSalaryPrice)
        if (!Number.isFinite(salary) || salary < 0) return res.status(400).json({ msg: 'Укажите корректную ЗП за лида' })
        const user = lidorubName ? await usersModel.findOne({ name: lidorubName }).select('_id').lean() : null
        if (lidorubName && !user) return res.status(400).json({ msg: 'Лидоруб не найден' })
        const updated = await LeadSource.findByIdAndUpdate(req.params.id, { $set: {
            ...(user ? { lidorub: user._id } : {}),
            leadSalaryPrice: salary,
            statusOKK: Boolean(statusOKK),
            commentOKK: String(commentOKK || ''),
            isEdited: Boolean(isEdited)
        } }, { new: true }).populate('lidorub', 'name rankName').lean()
        if (!updated) return res.status(404).json({ msg: 'Лид не найден' })
        res.json({ lead: updated })
    } catch (error) { res.status(500).json({ msg: error.message }) }
})

router.put('/api/transfers/holds/:id', async (req, res) => {
    try {
        const { offerName, lidorubName, broker, price, residenceStatus } = req.body || {}
        const amount = Number(price)
        if (!String(offerName || '').trim() || !String(residenceStatus || '').trim() || !Number.isFinite(amount) || amount < 0) {
            return res.status(400).json({ msg: 'Проверьте имя офера, статус и сумму' })
        }
        const user = lidorubName ? await usersModel.findOne({ name: lidorubName }).select('_id').lean() : null
        if (lidorubName && !user) return res.status(400).json({ msg: 'Лидоруб не найден' })
        const updated = await Hold.findByIdAndUpdate(req.params.id, { $set: {
            offerName: String(offerName).trim(),
            broker: String(broker || '').trim(),
            price: amount,
            residenceStatus: String(residenceStatus).trim(),
            ...(user ? { lidorub: user._id } : {})
        } }, { new: true })
        if (!updated) return res.status(404).json({ msg: 'Холд не найден' })
        const date = dayjs(updated.startedAt).format('YYYY-MM-DD')
        try { await setUsersStatsToDB(date, date) }
        catch (error) { console.error(`Не удалось пересчитать зарплатную после изменения холда: ${error.message}`) }
        res.json({ hold: updated })
    } catch (error) {
        res.status(error.code === 11000 ? 409 : 500).json({ msg: error.code === 11000 ? 'Холд с такой связкой уже существует' : error.message })
    }
})

router.delete('/api/transfers/holds/:id', async (req, res) => {
    try {
        const hold = await Hold.findByIdAndDelete(req.params.id)
        if (!hold) return res.status(404).json({ msg: 'Холд не найден' })
        const date = dayjs(hold.startedAt).format('YYYY-MM-DD')
        try { await setUsersStatsToDB(date, date) }
        catch (error) { console.error(`Не удалось пересчитать зарплатную после удаления холда: ${error.message}`) }
        res.json({ msg: 'Холд удалён' })
    } catch (error) { res.status(500).json({ msg: error.message }) }
})

router.post('/api/transfers/create', async (req, res) => {
    try {
        const { transferObject } = req.body;
  
        const userId = await getUserIdByName(transferObject.userName);
      
        if (!userId || !userId._id) {
            return res.status(400).json({ msg: 'User not found' });
        }
  
        const newTransferObject = new transfersModel({
            date: transferObject.date,
            userName: transferObject.userName,
            userId: userId._id,
            phone: transferObject.phone.replace(/\D/g, ''),
            client: transferObject.client,
            description: transferObject.description
        });
  
        await newTransferObject.save();
  
        res.status(200).json({
            msg: 'transfer created successfully'
        });
    } catch (e) {
        res.status(500).json({
            msg: e.message
        });
    }
});

router.get('/api/transfers/get', async (req, res) => {

    try {

        const { gte, lte } = req.query

        const transfersByDate = await transfersModel.find({
            date: {
                $gte: gte,
                $lte: lte
            }
        })

        res.status(200).json({
            transfers: transfersByDate
        })

    } catch (e) {
        res.status(500).json({
            msg: e.message
        })
    }

})

module.exports = router

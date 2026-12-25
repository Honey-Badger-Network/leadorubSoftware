const dayjs = require('dayjs')
const axios = require('axios')
const mongoose = require('mongoose')
const crone = require('node-cron')
const dotenv = require('dotenv')
const { Router } = require('express');

const leadsModel = require('../models/leadsModel')
const usersStats = require('../models/usersStats.js')

const { getInfoLeadIsUnique, getLeadsByUser, getDistintBetweenUnUniqueLeads } = require('../services/leadsService.js')
const { getDifferenceByCalls } = require('../services/skorozvonService.js')
const { getUserIdByName } = require('../services/usersService')
const { setUsersStatsToDB } = require('../crones/setUsersStats.js')


const router = Router()

router.get('/api/leads/get', async (req, res) => {
    try {
        const { gte, lte, statusOKK, isUnique } = req.query

        const statuses = req.query['statuses[]'];
        const users = req.query['users[]']
        
        console.log(statuses, users)

        const filter = {
            date: {
                $gte: gte,
                $lte: lte
            }
        }

        // TODO: потом подумать как и переделать логику фильтра

        if (statusOKK) {
            // тогда либо true или false
            filter.statusOKK = statusOKK 
        }

        if (isUnique) {
            // тогда либо true или false
            filter.isUniquePhone = isUnique
        }
  
        if (users) {
            const usersFilter = Array.isArray(users) ? users : [users];
            filter.userName = { $in: usersFilter };
        }
  
        if (statuses) {
            const statusesFilter = Array.isArray(statuses) ? statuses : [statuses];
            filter.residenceStatus = { $in: statusesFilter };
        }

        console.log(filter, 'filter filter')
  
        const leadsData = await leadsModel.find(filter);
  
        res.status(200).json({
            leads: leadsData
        });
    } catch (e) {
        res.status(500).json({
            msg: e.message
        });
    }
});

router.get('/api/leads/aggregateByProject', async (req, res) => {
    try {

        const { gte, lte } = req.query

        if (!gte || !lte || !dayjs(gte).isValid() || !dayjs(lte).isValid()) {
            return res.status(400).json({
                msg: 'Укажите корректные даты начала и окончания периода'
            })
        }

        if (dayjs(gte).isAfter(dayjs(lte), 'day')) {
            return res.status(400).json({
                msg: 'Дата начала не может быть позже даты окончания'
            })
        }

        const leadsList = await leadsModel.find({
            date: {
                $gte: gte,
                $lte: lte
            }
        }).lean()

        const aggregatedByProjectObject = Object.create(null)

        leadsList.forEach((lead) => {
            const projectName = lead.leadProject?.trim() || 'Без названия'
            const countHold = Number(lead.countHold)

            if (aggregatedByProjectObject[projectName]) {
                aggregatedByProjectObject[projectName].countLeads += 1
                aggregatedByProjectObject[projectName].countHolds += Number.isFinite(countHold) ? countHold : 0
                aggregatedByProjectObject[projectName].countTargets += lead.statusOKK === true ? 1 : 0

                if (lead.phone) {
                    aggregatedByProjectObject[projectName].phones.push(lead.phone)
                }
            } else {
                aggregatedByProjectObject[projectName] = {
                    projectName,
                    countLeads: 1,
                    countHolds: Number.isFinite(countHold) ? countHold : 0,
                    phones: lead.phone ? [lead.phone] : [],
                    countTargets: lead.statusOKK === true ? 1 : 0
                }
            }
        })

        const aggregatedByProjectArray = Object.values(aggregatedByProjectObject)
            .sort((firstProject, secondProject) => secondProject.countLeads - firstProject.countLeads)

        res.status(200).json({
            data: aggregatedByProjectArray
        })

    } catch (e) {
        console.log(e.message)
        res.status(500).json({
            msg: e.message
        })
    }
})

router.post('/api/leads/upsert', async (req, res) => {
    try {
        const { leadsData, date } = req.body

        console.log(leadsData, 'leadsData leadsData leadsData')

        for (let lead of leadsData) {
            
            const updateData = { ...lead };
            delete updateData._id;

            const result = await leadsModel.findOneAndUpdate(
                { phone: lead.phone, date: lead.date },
                { $set: updateData },
                { upsert: true, returnDocument: 'after' }
            );
        }

        let formatDate = dayjs(date).format('YYYY-MM-DD')
        let formatNowDate = dayjs(new Date).format('YYYY-MM-DD')

        if (formatDate < formatNowDate) {
            console.log('не сегодняшняя дата', formatNowDate, '!!!!!!')

            let updateStatsSalary = await setUsersStatsToDB(formatDate, formatDate)
        } else {
            console.log('запрос измеения маисва лидов сегодня !!!!!!!')
        }

        res.status(200).json({
            msg: 'leads updated successfuly'
        })

    } catch (e) {
        res.status(500).json({
            msg: e.message
        })
    }

})

router.post('/api/leads/offers/edit', async (req, res) => {
    try {

        let { leadObject } = req.body

        const updatedLead = { ...leadObject }
        const leadId = updatedLead._id

        let newLeadPrice = 0
        let newLeadHoldCount = 0

        const oldLead = await leadsModel.findById(leadId).lean()
        if (!oldLead) return res.status(404).json({ msg: 'Лид не найден' })
        let editedLeadDate = dayjs(updatedLead.date).format('YYYY-MM-DD')
        const selectedUserId = updatedLead.userName ? await getUserIdByName(updatedLead.userName) : null

        updatedLead.offersList.forEach((offer) => {
            if (['hold', 'confirmed', 'refused'].includes(offer.status)) {
                const price = Number(offer.price) || 0
                newLeadPrice += price
                newLeadHoldCount += 1
            }
        })

        const countHold = updatedLead.createdAfterSync ? Math.max(0, Number(updatedLead.countHold) || 0) : newLeadHoldCount

        const resultByUpdateLeadOffers = await leadsModel.findOneAndUpdate(
            { _id: leadId },
            { 
                $set: {
                    price: newLeadPrice,
                    offersList: updatedLead.offersList,
                    countHold,
                    broker: updatedLead.broker,
                    date: editedLeadDate,
                    userName: updatedLead.userName,
                    ...(selectedUserId ? { user: selectedUserId } : {}),
                    residenceStatus: updatedLead.residenceStatus
                } 
            }
        )

        const datesToRebuild = new Set([oldLead.date, editedLeadDate].filter(Boolean))
        for (const date of datesToRebuild) await setUsersStatsToDB(date, date)

        res.status(200).json({
            result: resultByUpdateLeadOffers 
        })

    } catch (e) {
        console.log(e.message)
        res.status(500).json({
            msg: e.message
        })
    }
})

router.post('/api/leads/edit', async (req, res) => {
    try {

        let { editedLead } = req.body

        const updateData = { ...editedLead }
        delete updateData._id;

        const result = await leadsModel.findOneAndUpdate(
            { phone: editedLead.phone, date: editedLead.date },
            { $set: updateData },
            { upsert: true, returnDocument: 'after' }
        );

        res.status(200).json({
            msg: 'Лид успешно редактированый'
        })

    } catch (e) {
        console.log(e.message)
        res.status(500).json({
            msg: e.message
        })
    }
})

router.post('/api/leads/delete', async (req, res) => {
    try {

        let { leadId } = req.body

        const result = await leadsModel.findOneAndDelete({
            _id: leadId
        })

        res.status(200).json({
            msg: 'Лид успешно удален'
        })

    } catch (e) {
        console.log(e.message)
        res.status(500).json({
            msg: e.message
        })
    }
})

// сдесь будут добавляся лиды системеные но созданые админом если вдруг не получилось спарсить с скорозвона ебучего
router.post('/api/leads/create', async (req, res) => {

    try {

        const { leadObject } = req.body

        if (!leadObject || typeof leadObject.userName !== 'string' || !leadObject.userName.trim()) {
            return res.status(400).json({ msg: 'Выберите сотрудника для ручного лида' })
        }

        const userId = await getUserIdByName(leadObject.userName)

        if (!userId) {
            return res.status(400).json({ msg: 'Выбранный сотрудник не найден. Обновите список сотрудников и выберите его заново.' })
        }

        const infoByUniqueLead = await getInfoLeadIsUnique(leadObject.phone, leadObject.date, leadObject.date, userId.name)

        if (infoByUniqueLead) {
            leadObject.isUniquePhone = infoByUniqueLead.isUniquePhone
            leadObject.lastPhoneCalled = infoByUniqueLead.lastPhoneCalled
        } else {
            leadObject.isUniquePhone = true
            leadObject.lastPhoneCalled = 'first'
        }

        let isUniqueOtherInfo = getDistintBetweenUnUniqueLeads(leadObject, userId)

        if (isUniqueOtherInfo) {
            leadObject.uniqueState = isUniqueOtherInfo.dateState
            leadObject.leadSalaryPrice = isUniqueOtherInfo.realSalaryToLead
        }

        let selfLeadValue = false

        if (leadObject.selfLead === 'На застройщика') {
            selfLeadValue = true
        } else if (leadObject.selfLead === 'На брокера') {
            selfLeadValue = false
        } else if (leadObject.selfLead === 'Ручной') {
            selfLeadValue = false
        }

        const newLeadObject = leadsModel({
            date: leadObject.date,
            time: leadObject.time || null,
            broker: leadObject.broker,
            price: leadObject.price,
            phone: leadObject.phone.replace(/\D/g, ''),
            audioArray: leadObject.audioArray,
            residenceStatus: leadObject.residenceStatus,
            statusOKK: leadObject.statusOKK,
            // selfLead: leadObject.selfLead.value,
            selfLead: selfLeadValue,
            selfLeadName: leadObject.selfLead,
            user: userId?._id ?? null,
            userName: leadObject.userName,
            countHold: leadObject.countHold,
            isEdited: true,
            isUniquePhone: leadObject.isUniquePhone,
            lastPhoneCalled: leadObject.lastPhoneCalled,
            uniqueState: leadObject.uniqueState,
            leadSalaryPrice: leadObject.leadSalaryPrice,
        })

        console.log(newLeadObject, 'newLeadObject !!!!!')

        const result = await newLeadObject.save()

        res.status(200).json({
            msg: 'lead created successfuly'
        })

    } catch (e) {
        res.status(500).json({
            msg: e.message
        })
    }

})


router.get('/api/leads/intensity', async (req, res) => {
    try {

        const { gte, userName } = req.query

        const lte = dayjs(gte).endOf('week').format('YYYY-MM-DD')

        let leads = await getLeadsByUser(gte, lte, userName)

        let intensity = {}

        leads.forEach((lead) => {
            if (!intensity[lead.date]) {
                intensity[lead.date] = [lead]
            } else {
                intensity[lead.date].push(lead)
            }
        })

        res.status(200).json({
            intensity
        })

    } catch (e) {
        res.status(500).json({
            msg: e.message
        })
    }
})

router.get('/api/test/diffinity', async (req, res) => {

    try {

        let { gte, lte } = req.query

        let difinityObjectsArray = []

        let usersStatsArrayOfUsers = await usersStats.find({
            date: {
                $gte: gte,
                $lte: lte
            }
        })

        for (let user of usersStatsArrayOfUsers) {
            let data = await getDifferenceByCalls(gte, lte, user)

            difinityObjectsArray.push(data)

        }

        res.status(200).json({
            data: difinityObjectsArray
        })

    } catch (e) {
        res.status(500).json({
            msg: e.message
        })
        console.log(e.message)
    }


})

module.exports = router

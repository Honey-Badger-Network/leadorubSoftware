const dayjs = require('dayjs')
const axios = require('axios')
const mongoose = require('mongoose')
const crone = require('node-cron')
const dotenv = require('dotenv')

const LeadSource = require('../models/leadSourceModel.js')
const Hold = require('../models/holdModel.js')
const usersModel = require('../models/usersModel.js')
const { calculateFinanceParts } = require('../services/financeClearService.js')

const { getSkorozvonCalls, getSkorozvonCallsFromProfile, getDifferenceByCalls } = require('../services/skorozvonService.js')
const { geteUsersCalls } = require('../services/speedCallsService.js')
const { calculateClearByUser } = require('../services/leadsService.js')
const { calculateSalaryLeadorub, calculateSalaryHoldorub, calculateBonusToTargetsLeadorub, calculateBonusToClearPrice } = require('../services/salaryService.js')
const { getAllUsers, getUserIdByName, upserUsersStatsToDB } = require('../services/usersService.js')

const pendingUpdatesByDate = new Map()

async function setUsersStatsToDB(gte, lte) {
    const date = dayjs(gte).format('YYYY-MM-DD')
    const previous = pendingUpdatesByDate.get(date) || Promise.resolve()
    // Both scheduled jobs can request the same payroll date at 21:00.
    const update = previous.catch(() => {}).then(() => saveUsersStats(gte, lte))
    pendingUpdatesByDate.set(date, update)
    try {
        return await update
    } finally {
        if (pendingUpdatesByDate.get(date) === update) pendingUpdatesByDate.delete(date)
    }
}

async function saveUsersStats(gte, lte) {
    
    const usersCalls = await getSkorozvonCalls(gte, lte)
    const allUsersInModel = await usersModel.find()
    // const usersList = await getAllUsers()



    let speedCallsData = await geteUsersCalls(gte, lte)

    // нужно сопоставить по user и по email, чтобы получить статистику по звонкам и по лидам в одном объекте для каждого юзера. 
    // console.log(speedCallsData, 'speedCallsData speedCallsData speedCallsData')
    // console.log(usersCalls, 'usersCalls usersCalls usersCalls')
    
    const usersCallsWithoutZeroCalls = usersCalls.filter((callUser) => {
        return callUser.countCalls > 0
    })

    const [dayLeads, dayHolds] = await Promise.all([
        LeadSource.find({ date: { $gte: dayjs(gte).format('YYYY-MM-DD'), $lte: dayjs(lte).format('YYYY-MM-DD') } }).select('lidorub leadSalaryPrice statusOKK').lean(),
        Hold.find({ startedAt: { $gte: new Date(`${dayjs(gte).format('YYYY-MM-DD')}T00:00:00`), $lte: new Date(`${dayjs(lte).format('YYYY-MM-DD')}T23:59:59.999`) } }).select('lidorub price residenceStatus').lean()
    ])
    const holdStatuses = new Set(['hold', 'confirmed', 'refused'])
    const statsByUserId = new Map()
    const statsFor = userId => {
        const key = String(userId || '')
        if (!statsByUserId.has(key)) statsByUserId.set(key, { countLeads: 0, countTargets: 0, leadSalaryPrice: 0, countHolds: 0, sumHold: 0 })
        return statsByUserId.get(key)
    }
    for (const lead of dayLeads) {
        if (!lead.lidorub) continue
        const stats = statsFor(lead.lidorub)
        stats.countLeads++
        if (lead.statusOKK === true) {
            stats.countTargets++
            stats.leadSalaryPrice += Number(lead.leadSalaryPrice) || 0
        }
    }
    for (const hold of dayHolds) {
        if (!hold.lidorub || !holdStatuses.has(hold.residenceStatus)) continue
        const stats = statsFor(hold.lidorub)
        stats.countHolds++
        stats.sumHold += Number(hold.price) || 0
    }


    const usersCallsByEmail = new Map()
    usersCallsWithoutZeroCalls.forEach((user) => {
        if (user.email) usersCallsByEmail.set(user.email, user)
    })

    speedCallsData.forEach((user) => {
        let userObj = allUsersInModel.find((user2) => {
            return user2.email === user.user
        })

        if (userObj) {

            const speedCallsUser = {
                name: userObj.name,
                email: userObj.email,
                countCalls: user.calls.totalCalls || 0,
                countCallsWithMan: user.calls.callsWithMan || 0,
                countMissedCalls: user.calls.missedCalls || 0,
                countCallsResultReCall: user.calls.callsReCallResult || 0,
                totalMinutesOnLine: user.calls.totalMinutes || 0
            }

            const existingUser = usersCallsByEmail.get(userObj.email)
            if (existingUser) {
                for (const field of ['countCalls', 'countCallsWithMan', 'countMissedCalls', 'countCallsResultReCall', 'totalMinutesOnLine']) {
                    existingUser[field] = (Number(existingUser[field]) || 0) + (Number(speedCallsUser[field]) || 0)
                }
            } else {
                usersCallsByEmail.set(userObj.email, speedCallsUser)
                usersCallsWithoutZeroCalls.push(speedCallsUser)
            }
        }

    })

    const usersToUpdate = [...usersCallsWithoutZeroCalls]
    for (const [userId] of statsByUserId) {
        if (!userId) continue
        const modelUser = allUsersInModel.find(item => String(item._id) === userId)
        if (modelUser && !usersToUpdate.some(item => item.email === modelUser.email)) {
            usersToUpdate.push({ name: modelUser.name, userName: modelUser.name, email: modelUser.email, countCalls: 0 })
        }
    }

    for (let user of usersToUpdate) {
        const userObjectWithModel = allUsersInModel.find(user2 => user2.email === user.email)
            || allUsersInModel.find(user2 => user2.name === user.name)
        const usersCallsObject = statsByUserId.get(String(userObjectWithModel?._id || ''))

        if (userObjectWithModel) {
            user.password = userObjectWithModel.password
        }

        user.userName = userObjectWithModel?.name || user.name
        user.countLeads = usersCallsObject?.countLeads || 0
        user.countHolds = usersCallsObject?.countHolds || 0
        user.sumHold = usersCallsObject?.sumHold || 0
        user.countTargets = usersCallsObject?.countTargets || 0
        user.leadSalaryPrice = usersCallsObject?.leadSalaryPrice || 0

        let fullUserObject = userObjectWithModel || await getUserIdByName(user.userName)

        if (fullUserObject) {
            user.rankName = fullUserObject.rankName
            user._id = fullUserObject._id
        }

        if (user.rankName === "leadorub") {
            user.salary = calculateSalaryLeadorub(user)
        } else if (user.rankName === "holdorub") {
            // user.salary = await calculateSalaryHoldorub(gte, lte, user)
            user.salary = calculateSalaryLeadorub(user)
        }

        let clearData = await calculateClearByUser(user, usersCallsWithoutZeroCalls.length, dayjs(gte).format('YYYY-MM-DD'))

        user.clear = clearData.clear

        let scriptBonus = 0

        // для новой мотивации бонус по кол-ву целевых убрать TODO если что потом раскоментить
        // scriptBonus += await calculateBonusToTargetsLeadorub(user)
        // scriptBonus += await calculateBonusToClearPrice(user)

        user.scriptBonus = scriptBonus
        user.date = dayjs(gte).format('YYYY-MM-DD')

        const financeParts = calculateFinanceParts(user, usersCallsWithoutZeroCalls.length, user.date)
        
        user.financeClear = Math.round(financeParts.financeClear)
        user.ropSalary = Math.round(financeParts.ropSalary)
        user.baseMinuse = Math.round(financeParts.baseMinuse)

        const result = await upserUsersStatsToDB(user)
    }

    console.log(`Обновление статисткиа юзеров завершилось в БД в ${dayjs(gte).format('YYYY-MM-DD')}`)

    return true
}


async function setUsersStatsByManyDays() {
    const startDate = '2026-07-02'
    const endDate = '2026-07-18'

    const totalDays = dayjs(endDate).diff(dayjs(startDate), 'day') + 1

    const promises = [];
    for (let i = 0; i < totalDays; i++) {
        const currentDate = dayjs(startDate).add(i, 'day').format('YYYY-MM-DD')
        promises.push(setUsersStatsToDB(currentDate, currentDate))
    }

    await Promise.all(promises)
    console.log('Все обновления завершены по скорозвон статистикс')
}


function setUsersStatsCrone() {
    const cronHour = '0,30 * * * *'
    const cronMinute = '*/15 * * * *'
    const cronExpression = '*/5 * * * *'

    const update = date => setUsersStatsToDB(date, date)
        .catch(error => console.error('Ошибка обновления зарплатной статистики:', error.message))
    update(new Date('2026-12-14'))
    // setUsersStatsByManyDays()
  
    crone.schedule(cronHour, () => {
        return update(new Date())
    })
}

module.exports = { setUsersStatsCrone, setUsersStatsToDB }

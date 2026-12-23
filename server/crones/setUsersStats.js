const dayjs = require('dayjs')
const axios = require('axios')
const mongoose = require('mongoose')
const crone = require('node-cron')
const dotenv = require('dotenv')

const leadsModel = require('../models/leadsModel.js')
const usersModel = require('../models/usersModel.js')
const { calculateFinanceParts } = require('../services/financeClearService.js')

const { getSkorozvonCalls, getSkorozvonCallsFromProfile, getDifferenceByCalls } = require('../services/skorozvonService.js')
const { geteUsersCalls } = require('../services/speedCallsService.js')
const { getLeadsToDate, aggregateUsersLeads, calculateClearByUser } = require('../services/leadsService.js')
const { calculateSalaryLeadorub, calculateSalaryHoldorub, calculateBonusToTargetsLeadorub, calculateBonusToClearPrice } = require('../services/salaryService.js')
const { getAllUsers, getUserIdByName, upserUsersStatsToDB } = require('../services/usersService.js')

async function setUsersStatsToDB(gte, lte) {
    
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

    const usersLeads = await getLeadsToDate(gte, lte)
    const aggregatedUsersLeads = await aggregateUsersLeads(usersLeads)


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

    for (let user of usersCallsWithoutZeroCalls) {

        let usersCallsObject = aggregatedUsersLeads.find((item) => {
            return item.userName === user.name
        })

        let userObjectWithModel = allUsersInModel.find((user2) => {
            return user2.email === user.email
        })

        if (userObjectWithModel) {
            user.password = userObjectWithModel.password
        }

        if (usersCallsObject) {
            user.userName = usersCallsObject.userName
            user.countLeads = usersCallsObject.countLeads || 0
            user.countHolds = usersCallsObject.countHolds || 0
            user.sumHold = usersCallsObject.sumHold || 0
            user.countTargets = usersCallsObject.countTargets || 0
            user.leadSalaryPrice = usersCallsObject.leadSalaryPrice || 0
        } else {
            user.userName = user.name
            user.countLeads = 0
            user.countHolds = 0
            user.sumHold = 0
            user.countTargets = 0
            user.leadSalaryPrice = 0
        }

        let fullUserObject = await getUserIdByName(user.userName)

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

    setUsersStatsToDB(new Date('2026-12-22'), new Date('2026-12-22'))
    // setUsersStatsByManyDays()
  
    crone.schedule(cronHour, () => {
        setUsersStatsToDB(new Date(), new Date())
    })
}

module.exports = { setUsersStatsCrone, setUsersStatsToDB }

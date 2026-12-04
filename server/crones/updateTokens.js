const dayjs = require('dayjs')
const axios = require('axios')
const mongoose = require('mongoose')
const crone = require('node-cron')
const dotenv = require('dotenv')

const { getSpeedCallsToken } = require('../services/speedCallsService.js')


// TODO если будут еще какието то интеграция то по токенам буду обновлять их сдесь


async function getSpeedCalls() {
    try {
        const token = await getSpeedCallsToken()
        console.log(token, 'token for speedCalls')
    } catch (e) {
        console.log(`ошибка обновления ткоена speedCalls ${e.message}`)
    }
}

function setUpdateTokensValues() {
    const cronTenMinutes = '0,10 * * * *'

    getSpeedCalls()
  
    crone.schedule(cronTenMinutes, () => {
        getSpeedCalls()
    })
}

module.exports = { setUpdateTokensValues }
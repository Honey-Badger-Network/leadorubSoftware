const axios = require('axios')
const dotenv = require('dotenv')

const tokensModel = require('../models/tokens.js')

dotenv.config()

const {
    speedCallsClientId,
    speedCallsClientSecret,
    speedCallsBaseUrl = 'http://141.133.184.164:3000'
} = process.env

async function getSpeedCallsToken() {
    if (!speedCallsClientId || !speedCallsClientSecret) {
        throw new Error('Не заданы speedCallsClientId и speedCallsClientSecret')
    }

    const body = new URLSearchParams({
        grant_type: 'client_credentials',
        scope: 'employees:read calls:read'
    })

    try {
        const response = await axios.post(`${speedCallsBaseUrl}/oauth/token`, body.toString(), {
            auth: {
                username: speedCallsClientId,
                password: speedCallsClientSecret
            },
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            timeout: 30000
        })

        const accessToken = response.data?.access_token
        if (!accessToken) throw new Error('SpeedCalls не вернул access_token')
        return accessToken
    } catch (error) {
        const details = error.response?.data ? `: ${JSON.stringify(error.response.data)}` : ''
        throw new Error(`Ошибка получения токена SpeedCalls (${error.response?.status || 'network'}): ${error.message}${details}`)
    }
}

async function upsertTokenSpeedCallsToDB(token) {
    try {
        const resultToUpdate = await tokensModel.findOneAndUpdate()
        // название интеграции speedCalls
    } catch (e) {
        console.log(`ошибка обновления токена speedCalls в БД ${e.message}`)
    }
}

async function getEmployes() {
    try {
        const accessToken = await getSpeedCallsToken()

        console.log(accessToken, 'accessToken')

        const response = await axios.get(`${speedCallsBaseUrl}/integrations/v1/employees`, {
            params: {
                page: 1,
                limit: 100
            },
            headers: {
                Authorization: `Bearer ${accessToken}`
            },
            timeout: 30000
        })

        console.log(response.data, 'speedcalls employes')

        return response.data
    } catch (e) {
        console.log('ошибк получения юзеров с speedcalls', e.message)
        return null
    }
}

module.exports = { getSpeedCallsToken, getEmployes }

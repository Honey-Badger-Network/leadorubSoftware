const dayjs = require('dayjs')
const axios = require('axios')
const mongoose = require('mongoose')
const crone = require('node-cron')
const dotenv = require('dotenv')

dotenv.config()

const { speedCallsClientId, speedCallsClientSecret } = process.env

async function getSpeedCallsToken() {
    try {
        const response = await axios.post('http://141.133.184.164:3000/oauth/token', {
            client_id: speedCallsClientId,
            client_secret: speedCallsClientSecret,
            grant_type: 'client_credentials'
        })
        console.log(response)
        return response
    } catch (e) {
        console.log('ошибка получения токена speedCalls', e.message)
    }
}

async function getEmployes() {
    try {

        const token = await getSpeedCallsToken()

        console.log(token)

        const response = await axios.get('http://141.133.184.164:3000/employees', {
            params: {
                page: 1,
                limit: 100
            },
            headers: {
                Authorization: `Bearer ${token}`
            }
        })

        console.log(response)

    } catch (e) {
        console.log('ошибк получения юзеров с speedcalls', e.message)
        return null
    }
}

module.exports = { getEmployes }
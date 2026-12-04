const crone = require('node-cron')
const { refreshSpeedCallsToken, geteUsersCalls } = require('../services/speedCallsService.js')


// TODO если будут еще какието то интеграция то по токенам буду обновлять их сдесь


async function updateSpeedCallsToken() {
    try {
        const token = await refreshSpeedCallsToken()
        console.log(`токен speedCalls обновлён до ${token.expiresAt?.toISOString?.() || 'неизвестного срока'}`)
        return token
    } catch (e) {
        console.log(`ошибка обновления ткоена speedCalls ${e.message}`)
        return null
    }
}

async function setUpdateTokensValues() {
    const cronTenMinutes = '*/10 * * * *'

    updateSpeedCallsToken()
    let data = await geteUsersCalls('2026-11-28', '2026-12-05')
  
    console.log(data, 'data data data')

    crone.schedule(cronTenMinutes, () => {
        updateSpeedCallsToken()
    }, { timezone: 'Europe/Moscow' })
}

module.exports = { setUpdateTokensValues, updateSpeedCallsToken }

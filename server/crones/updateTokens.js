const crone = require('node-cron')
const { refreshSpeedCallsToken } = require('../services/speedCallsService.js')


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

function setUpdateTokensValues() {
    const cronTenMinutes = '*/10 * * * *'

    updateSpeedCallsToken()
  
    crone.schedule(cronTenMinutes, () => {
        updateSpeedCallsToken()
    }, { timezone: 'Europe/Moscow' })
}

module.exports = { setUpdateTokensValues, updateSpeedCallsToken }

const { Router } = require('express')
const tokensModel = require('../models/tokens')
const { refreshSpeedCallsToken } = require('../services/speedCallsService')

const router = Router()

function presentToken(token) {
    if (!token) return null
    const value = String(token)
    return {
        integrationName: token.integrationName,
        tokenType: token.tokenType || 'Bearer',
        scope: token.scope || '',
        issuedAt: token.issuedAt,
        expiresAt: token.expiresAt,
        createdAt: token.createdAt,
        updatedAt: token.updatedAt,
        tokenPreview: value.length > 10 ? `${value.slice(0, 5)}…${value.slice(-4)}` : '••••••••'
    }
}

router.get('/api/tokens', async (req, res) => {
    try {
        const tokens = await tokensModel.find({}).sort({ integrationName: 1 }).lean()
        res.json({ data: tokens.map(presentToken) })
    } catch (error) {
        res.status(500).json({ msg: error.message })
    }
})

router.post('/api/tokens/speedcalls/refresh', async (req, res) => {
    try {
        const token = await refreshSpeedCallsToken()
        res.json({ data: presentToken(token), msg: 'Токен SpeedCalls обновлён' })
    } catch (error) {
        res.status(502).json({ msg: error.message })
    }
})

module.exports = router

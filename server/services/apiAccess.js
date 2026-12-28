const { timingSafeEqual } = require('node:crypto')
const usersModel = require('../models/usersModel')

const SESSION_COOKIE = 'crm.sid'
const botReadPaths = new Set([
    '/leads/get',
    '/transfers/leads',
    '/transfers/okk-leads'
])

function hasBotKey(req) {
    const key = process.env.LEADS_BOT_API_KEY
    const provided = req.get('X-API-Key')
    if (!key || !provided) return false
    const expected = Buffer.from(key)
    const actual = Buffer.from(provided)
    return expected.length === actual.length && timingSafeEqual(expected, actual)
}

function botCanAccess(method, path) {
    return (['GET', 'HEAD'].includes(method) && botReadPaths.has(path))
        || (method === 'PUT' && /^\/transfers\/okk-leads\/[a-f0-9]{24}$/.test(path))
}

function needsAdmin(method, path) {
    if (/^\/(?:tokens|test)(?:\/|$)/.test(path)) return true
    if (/^\/transfers\/okk-leads(?:\/|$)/.test(path)) return true
    if (/^\/users\/[^/]+\/password$/.test(path)) return true
    if (path === '/salary/updateinfo') return true
    if (['GET', 'HEAD'].includes(method)) return false
    return /^\/(?:leads|transfers)(?:\/|$)/.test(path)
        || /^\/users\/(?:create|delete|edit)$/.test(path)
}

async function authorizeApi(req, res, next) {
    const path = req.path.toLowerCase().replace(/\/+$/, '')
    if (req.method === 'POST' && path === '/users/auth') return next()

    res.set('Cache-Control', 'no-store')
    if (req.get('X-API-Key') !== undefined) {
        if (!hasBotKey(req)) return res.status(401).json({ msg: 'Неверный ключ API' })
        if (!botCanAccess(req.method, path)) {
            return res.status(403).json({ msg: 'Маршрут недоступен боту' })
        }
        return next()
    }

    const userId = req.session?.userId
    if (!userId) return res.status(401).json({ msg: 'Войдите в CRM' })
    try {
        const user = await usersModel.findById(userId).select('rankName').lean()
        if (!user) return res.status(401).json({ msg: 'Войдите в CRM' })
        if (needsAdmin(req.method, path) && user.rankName !== 'admin') {
            return res.status(403).json({ msg: 'Требуются права администратора' })
        }
        req.crmUser = user
        return next()
    } catch (error) {
        return next(error)
    }
}

module.exports = { authorizeApi, SESSION_COOKIE }

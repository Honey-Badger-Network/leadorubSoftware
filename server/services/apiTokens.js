const { createHash, randomBytes } = require('node:crypto')
const ApiSession = require('../models/apiSession')

const expiresIn = 60 * 60

function digest(token) {
    return createHash('sha256').update(token).digest('hex')
}

async function issueAccessToken(user) {
    const accessToken = randomBytes(32).toString('base64url')
    await ApiSession.create({
        tokenDigest: digest(accessToken),
        user,
        expiresAt: new Date(Date.now() + expiresIn * 1000)
    })
    return { accessToken, tokenType: 'Bearer', expiresIn }
}

function findAccessSession(authorization) {
    const match = /^Bearer ([A-Za-z0-9_-]{43})$/i.exec(authorization || '')
    if (!match) return null
    return ApiSession.findOne({
        tokenDigest: digest(match[1]),
        expiresAt: { $gt: new Date() }
    }).select('user').lean()
}

function revokeAccessSession(id) {
    return ApiSession.deleteOne({ _id: id })
}

module.exports = { issueAccessToken, findAccessSession, revokeAccessSession }

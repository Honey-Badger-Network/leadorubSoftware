const axios = require('axios')
const dotenv = require('dotenv')
const dayjs = require('dayjs')

const tokensModel = require('../models/tokens.js')

dotenv.config()

const {
    speedCallsClientId,
    speedCallsClientSecret,
    speedCallsBaseUrl = 'http://141.133.184.164:3000',
} = process.env

async function requestSpeedCallsToken() {
    if (!speedCallsClientId || !speedCallsClientSecret) {
        throw new Error('Не заданы speedCallsClientId и speedCallsClientSecret')
    }

    const body = new URLSearchParams({ 
        grant_type: 'client_credentials',
        scope: 'employees:read calls:read leads:read projects:read'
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
        return {
            accessToken,
            tokenType: response.data?.token_type || 'Bearer',
            scope: response.data?.scope || speedCallsTokenScope || '',
            expiresIn: Number(response.data?.expires_in) || 900
        }
    } catch (error) {
        const details = error.response?.data ? `: ${JSON.stringify(error.response.data)}` : ''
        throw new Error(`Ошибка получения токена SpeedCalls (${error.response?.status || 'network'}): ${error.message}${details}`)
    }
}

async function upsertTokenSpeedCallsToDB(tokenData) {
    if (!tokenData?.accessToken) throw new Error('Нельзя сохранить пустой токен SpeedCalls')
    const issuedAt = new Date()
    const expiresAt = new Date(issuedAt.getTime() + tokenData.expiresIn * 1000)
    return tokensModel.findOneAndUpdate(
        { integrationName: 'speedCalls' },
        { $set: {
            token: tokenData.accessToken,
            tokenType: tokenData.tokenType || 'Bearer',
            scope: tokenData.scope || '',
            issuedAt,
            expiresAt
        } },
        { upsert: true, new: true, setDefaultsOnInsert: true }
    ).lean()
}

async function refreshSpeedCallsToken() {
    const tokenData = await requestSpeedCallsToken()
    return upsertTokenSpeedCallsToDB(tokenData)
}

async function getSpeedCallsToken() {
    const storedToken = await tokensModel.findOne({ integrationName: 'speedCalls' }).lean()
    if (!storedToken?.token) {
        throw new Error('Токен SpeedCalls ещё не сохранён в БД')
    }
    if (storedToken.expiresAt && new Date(storedToken.expiresAt).getTime() <= Date.now() + 30 * 1000) {
        throw new Error('Токен SpeedCalls истёк или скоро истечёт')
    }
    return storedToken.token
}

async function getEmployes() {
    try {
        const accessToken = await getSpeedCallsToken()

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

        return response.data
    } catch (e) {
        console.log('ошибк получения юзеров с speedcalls', e.message)
        return null
    }
}

async function getSpeedCallsDataUser(gte, lte, userEmail, accessToken) {
    try {
        const response = await axios.get(`${speedCallsBaseUrl}/integrations/v1/calls`, {
            params: {
                user: userEmail,
                from: dayjs(gte).format('YYYY-MM-DD'),
                to: dayjs(lte).format('YYYY-MM-DD')
            },
            headers: {
                Authorization: `Bearer ${accessToken}`
            }
        })
        return response
    } catch (e) {
        console.log(e.message)
        return null
    }
}

async function geteUsersCalls(gte, lte) {
    try {
        let usersCallsStats = []

        let usersData = await getEmployes()
        const accessToken = await getSpeedCallsToken()

        for (let user of usersData.items) {
            let dataOfUser = await getSpeedCallsDataUser(gte, lte, user.email, accessToken)
            usersCallsStats.push(dataOfUser.data)
        }

        // тут делаю фильтрацию юзеров по тем кто звонил в этот день
        let usersWithCalls = usersCallsStats.filter((user) => {
            return user.calls.totalCalls > 0
        })

        return usersWithCalls
    } catch (e) {
        console.log(`ошибка получения статистики звонков юзера ${e.message}`)
        return []
    }
}

async function getSummaryUsersCalls(gte, lte) {
    try {

        const accessToken = await getSpeedCallsToken()

        const response = await axios.get(`${speedCallsBaseUrl}/integrations/v1/calls/summary`, {
            params: {
                from: dayjs(gte).format('YYYY-MM-DD'),
                to: dayjs(lte).format('YYYY-MM-DD')
            },
            headers: {
                Authorization: `Bearer ${accessToken}`
            }
        })
        return response.data
    } catch (e) {
        console.log(e.message)
        return []
    }
}

async function getSpeedCallsDataLeads(gte, lte) {
    try {
        const accessToken = await getSpeedCallsToken()

        const response = await axios.get(`${speedCallsBaseUrl}/integrations/v1/leads`, {
            params: {
                from: dayjs(gte).format('YYYY-MM-DD'),
                to: dayjs(lte).format('YYYY-MM-DD')
            },
            headers: {
                Authorization: `Bearer ${accessToken}`
            }
        })

        return response.data
    } catch (e) {
        console.log(e.message)
        return []
    }
}

async function getSpeedCallsDataProjects(gte, lte, project) {
    try {
        const accessToken = await getSpeedCallsToken()

        const response = await axios.get(`${speedCallsBaseUrl}/integrations/v1/projects`, {
            params: {
                from: dayjs(gte).format('YYYY-MM-DD'),
                to: dayjs(lte).format('YYYY-MM-DD'),
                groupBy: project
            },
            headers: {
                Authorization: `Bearer ${accessToken}`
            }
        })

        return response.data
    } catch (e) {
        console.log(e.message)
        return []
    }
}

module.exports = {
    getSpeedCallsToken,
    requestSpeedCallsToken,
    refreshSpeedCallsToken,
    upsertTokenSpeedCallsToDB,
    getEmployes,
    geteUsersCalls,
    getSummaryUsersCalls,
    getSpeedCallsDataLeads,
    getSpeedCallsDataProjects
}

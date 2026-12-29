const axios = require('axios')
const model = require('../models/baseStats')
const { loadBaseAnalyticsLeads } = require('./baseAnalyticsLeads')
const { getSkorozvonToken } = require('./skorozvonService')
const { createBaseStatsSource } = require('./baseStatsSource')
const { createBaseStatsSync } = require('./baseStatsSync')

const fetchCalls = createBaseStatsSource({ get: (...args) => axios.get(...args), getToken: getSkorozvonToken })
module.exports = createBaseStatsSync({ model, loadLeads: loadBaseAnalyticsLeads, fetchCalls })

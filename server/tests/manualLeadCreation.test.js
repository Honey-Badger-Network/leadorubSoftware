const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

function load(file, dependencies) {
    const context = { module: { exports: {} }, console: { log() {} }, require(name) {
        if (!(name in dependencies)) throw new Error(`Unexpected dependency: ${name}`)
        return dependencies[name]
    } }
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), context)
    return context.module.exports
}

function setup(user, priorLeads = []) {
    const saved = []
    const queries = []
    const handlers = {}
    const leadsModel = data => ({ save: async () => { saved.push(data); return data } })
    leadsModel.find = async query => { queries.push(query); return priorLeads }
    const common = { dayjs: require('dayjs'), axios: {}, mongoose: {}, 'node-cron': {}, dotenv: {} }
    const leadService = load('services/leadsService.js', {
        ...common, '../models/leadsModel.js': leadsModel, '../models/usersModel.js': {}
    })
    load('routes/leadsRoute.js', {
        ...common,
        express: { Router: () => ({ get() {}, post: (url, handler) => { handlers[url] = handler } }) },
        '../models/leadsModel': leadsModel, '../models/usersStats.js': {},
        '../services/leadsService.js': leadService,
        '../services/skorozvonService.js': {},
        '../services/usersService': { getUserIdByName: async () => user },
        '../crones/setUsersStats.js': {}
    })
    return {
        saved, queries,
        async create(leadObject) {
            const response = { statusCode: 200, status(code) { this.statusCode = code; return this }, json(body) { this.body = body; return this } }
            await handlers['/api/leads/create']({ body: { leadObject } }, response)
            return response
        }
    }
}

const lead = { userName: 'Оператор', phone: '9991234567', date: '2026-12-17', statusOKK: true, selfLead: 'Ручной', countHold: 0 }

test('manual leads use the selected employee role for lead pay and save their ID', async () => {
    for (const [rankName, expectedPay] of [['leadorub', 250], ['holdorub', 500]]) {
        const { create, saved, queries } = setup({ _id: 'u1', name: lead.userName, rankName })
        const response = await create({ ...lead })
        assert.equal(response.statusCode, 200)
        assert.equal(saved.length, 1)
        assert.equal(saved[0].user, 'u1')
        assert.equal(saved[0].leadSalaryPrice, expectedPay)
        assert.equal(saved[0].isUniquePhone, true)
        assert.equal(queries[0].userName, lead.userName)
    }
})

test('manual repeated leads retain the existing uniqueness payment rule', async () => {
    const date = require('dayjs')().format('YYYY-MM-DD')
    const previousDate = require('dayjs')().subtract(1, 'day').format('YYYY-MM-DD')
    const { create, saved } = setup({ _id: 'u1', name: lead.userName, rankName: 'leadorub' }, [{ date: previousDate }])
    assert.equal((await create({ ...lead, date })).statusCode, 200)
    assert.equal(saved[0].isUniquePhone, false)
    assert.equal(saved[0].leadSalaryPrice, 0)
})

test('missing or deleted employees return a readable error without saving a lead', async () => {
    for (const input of [undefined, { ...lead, userName: '' }, { ...lead }]) {
        const { create, saved, queries } = setup(undefined)
        const response = await create(input)
        assert.equal(response.statusCode, 400)
        assert.match(response.body.msg, /сотрудник/)
        assert.equal(saved.length, 0)
        assert.equal(queries.length, 0)
    }
})

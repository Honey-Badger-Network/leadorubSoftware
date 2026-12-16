const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const dayjs = require('dayjs')

function load(file, dependencies) {
    const context = { module: { exports: {} }, console: { log() {}, error() {} }, require(name) {
        if (!(name in dependencies)) throw new Error(`Unexpected dependency: ${name}`)
        return dependencies[name]
    } }
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), context)
    return context.module.exports
}

function setup(dates, { historyError = false, payrollErrorDate, conflict = false, remote = true } = {}) {
    const events = []
    const leads = dates.map((date, index) => ({ _id: String(index), phone: '9991234567', date,
        residenceStatus: 'created', price: 0, countHold: 0, offersList: [] }))
    const sync = load('services/residenceSync.js', {
        dayjs,
        './residenceReconciliation': require('../services/residenceReconciliation'),
        './payrollService': require('../services/payrollService'),
        '../models/leadsModel.js': {
            find: () => ({ lean: async () => structuredClone(leads) }),
            updateOne: async (filter, update) => {
                if (conflict) return { matchedCount: 0 }
                Object.assign(leads.find(lead => lead._id === filter._id), update.$set)
                events.push(['lead', filter._id])
                return { matchedCount: 1 }
            }
        },
        './residenceService.js': { getResidenceLeads: async () => ({ data: remote ? [
            { phone: '9991234567', status: 'hold', price: { offer: 10000 } }
        ] : [] }) },
        '../models/residenceSyncHistory': { create: async row => {
            events.push(['history', row.date])
            if (historyError) throw new Error('History unavailable')
        } },
        '../crones/setUsersStats': { setUsersStatsToDB: async (gte, lte) => {
            events.push(['payroll', gte, lte])
            if (gte === payrollErrorDate) throw new Error('Payroll unavailable')
        } }
    }).createResidenceSync
    return { sync, events }
}

test('direct sync awaits payroll once per changed lead date after all history writes', async () => {
    const { sync, events } = setup(['2026-12-15', '2026-12-14', '2026-12-15'])
    const result = await sync('2026-12-16')
    assert.equal(result.updated, 3)
    assert.deepEqual(events, [
        ['lead', '0'], ['history', '2026-12-15'],
        ['lead', '1'], ['history', '2026-12-14'],
        ['lead', '2'], ['history', '2026-12-15'],
        ['payroll', '2026-12-14', '2026-12-14'],
        ['payroll', '2026-12-15', '2026-12-15']
    ])
    events.length = 0
    await sync('2026-12-16')
    assert.deepEqual(events, [])
})

test('unmatched and concurrently changed leads do not trigger payroll', async () => {
    for (const options of [{ remote: false }, { conflict: true }]) {
        const { sync, events } = setup(['2026-12-14'], options)
        await sync('2026-12-16')
        assert.deepEqual(events, [])
    }
})

test('payroll still updates a saved lead date if history writing fails', async () => {
    const { sync, events } = setup(['2026-12-14', '2026-12-15'], { historyError: true })
    await assert.rejects(sync('2026-12-16'), /History unavailable/)
    assert.deepEqual(events.at(-1), ['payroll', '2026-12-14', '2026-12-14'])
    assert.equal(events.filter(event => event[0] === 'payroll').length, 1)
})

test('a failed payroll date does not prevent recalculating other changed dates', async () => {
    const { sync, events } = setup(['2026-12-14', '2026-12-15'], { payrollErrorDate: '2026-12-14' })
    await assert.rejects(sync('2026-12-16'), /Не удалось пересчитать зарплатную/)
    assert.deepEqual(events.slice(-2), [
        ['payroll', '2026-12-14', '2026-12-14'], ['payroll', '2026-12-15', '2026-12-15']
    ])
})

test('cron wrapper invokes the complete sync once and awaits its completion', async () => {
    const { sync, events } = setup(['2026-12-14'])
    const cron = load('crones/syncResidenceWeek.js', {
        'node-cron': {}, '../services/residenceSync': { createResidenceSync: sync }
    })
    const result = await cron.setResidenceSyncToDB('2026-12-16')
    assert.equal(result.updated, 1)
    assert.deepEqual(events.filter(event => event[0] === 'payroll'), [['payroll', '2026-12-14', '2026-12-14']])
})

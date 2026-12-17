import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LEAD_GROUPS, buildLeadTables, loadReportLeads } from './ropLeadTables.js'

const lead = (id, fields = {}) => ({ _id: String(id), date: '2026-12-17', phone: `999000000${id}`,
  userName: 'Анна', leadProject: 'База 1', broker: 'Брокер 1', countHold: 0,
  statusOKK: true, residenceStatus: 'created', isUniquePhone: true, ...fields })

test('loads the existing lead-list API and uses its leads response', async () => {
  const rows = [lead(1)]
  const result = await loadReportLeads(async (action, request) => {
    assert.equal(action, 'getDataList')
    assert.deepEqual(request, { col: 'api/leads/get', params: { gte: '2026-12-01', lte: '2026-12-17' } })
    return { leads: rows }
  }, ['2026-12-01', '2026-12-17'])
  assert.equal(result, rows)
  await assert.rejects(loadReportLeads(async () => ({ data: [] }), ['2026-12-01', '2026-12-17']))
})

test('each table metric opens exactly its leads, with the same classifications as base analytics', () => {
  const data = [lead(1, { countHold: 2, price: 10000 }), lead(2, { commentOKK: 'Перезвонить завтра' }),
    lead(3, { commentOKK: 'Нет обратной связи от брокера' }), lead(4, { residenceStatus: 'invalid' }),
    lead(5, { statusOKK: false, countHold: 1, isUniquePhone: false }), lead(6)]
  for (const dimension of ['employee', 'base', 'broker', 'offer']) {
    const [row] = buildLeadTables(data, dimension)
    for (const group of LEAD_GROUPS) assert.equal(row[group.key], row.buckets[group.key].length)
    assert.equal(row.all, 6)
    assert.equal(row.unique, 5)
    assert.equal(row.targets, 5)
    assert.equal(row.holds, 2)
    assert.equal(row.targetHolds, 1)
    assert.equal(row.countHolds, 3)
    assert.equal(row.holdAmount, 10000)
    assert.equal(row.targets, row.targetHolds + row.inProgress + row.callback + row.closedWithoutHold + row.noBrokerFeedback)
    assert.equal(row.buckets.callback[0]._id, '2')
    assert.equal(row.buckets.noBrokerFeedback[0]._id, '3')
    assert.equal(row.buckets.closedWithoutHold[0]._id, '4')
  }
})

test('a lead shared with two brokers only attributes holds to the matching broker', () => {
  const data = [lead(1, { countHold: 2, offersList: [null,
    { broker: 'А', offerName: 'ЖК 1', status: 'hold', price: 1000 },
    { broker: 'А', offerName: 'ЖК 2', status: 'confirmed', price: 2000 },
    { broker: 'Б', offerName: 'ЖК 3', status: 'created', price: 0 }
  ] })]
  const rows = buildLeadTables(data, 'broker')
  const a = rows.find(row => row.name === 'А')
  const b = rows.find(row => row.name === 'Б')
  assert.equal(a.all, 1)
  assert.equal(a.holds, 1)
  assert.equal(a.countHolds, 2)
  assert.equal(a.holdAmount, 3000)
  assert.equal(b.holds, 0)
  assert.equal(b.inProgress, 1)
  assert.equal(b.buckets.all[0].offersList.length, 1)
  assert.equal(data[0].countHold, 2)
  assert.equal(buildLeadTables(data, 'offer').length, 3)
})

test('missing dimensions and malformed offers keep the lead visible, reasons link to original records', () => {
  const data = [lead(1, { userName: '', broker: '', leadProject: '', offersList: [null], commentOKK: 'Дорого' }),
    lead(2, { userName: '', broker: '', leadProject: '', offersList: null, commentOKK: 'Дорого' })]
  const [row] = buildLeadTables(data, 'employee')
  assert.equal(row.name, 'Лидоруб не указан')
  assert.equal(row.all, 2)
  assert.equal(row.reasons[0].name, 'Дорого')
  assert.equal(row.reasons[0].leads.length, 2)
  assert.equal(buildLeadTables(data, 'broker')[0].all, 2)
  assert.deepEqual(buildLeadTables([], 'base'), [])
})

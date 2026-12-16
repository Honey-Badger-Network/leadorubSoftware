import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createWorkbook, salaryReportSheets, ropReportSheets } from './excelReports.js'

test('salary export preserves saved net and explains every deduction without counting totals twice', () => {
  const employee = { name: 'Иван', email: 'ivan@example.com', sumHold: 10000, countHolds: 2,
    totalMinutesOnLine: 100, countCalls: 10, ropSalary: 1000, baseMinuse: 1250, salary: 2000, financeClear: -786 }
  const [sheet] = salaryReportSheets([employee, { email: 'total@total.com', financeClear: -786 }])
  assert.equal(sheet.blocks.length, 1)
  assert.equal(sheet.blocks[0].employee, 'Иван')
  assert.equal(sheet.blocks[0].rows.length, 14)
  const values = Object.fromEntries(sheet.blocks[0].rows.map(row => [row[0], row[1]]))
  assert.equal(values['Сумма Свят, ₽'], 5000)
  assert.ok(Math.abs(values['Налог, ₽'] - 350) < 1e-9)
  assert.equal(values['Расходы на минуты, ₽'], 170)
  assert.equal(values['Расходы на звонки, ₽'], 6)
  assert.equal(values['ЗП брокера, ₽'], 750)
  assert.equal(values['Бонус брокера, ₽'], 260)
  assert.equal(values['Чистая, ₽'], -786)
  assert.ok(sheet.blocks[0].rows.every(row => row[2]))
  const differing = salaryReportSheets([{ ...employee, financeClear: -785.5 }])[0].blocks[0].rows
  assert.equal(differing.at(-1)[1], 0.5)
  assert.equal(salaryReportSheets([])[0].blocks.length, 0)
})

test('xlsx round trip preserves Cyrillic, numbers, period and formula-like names as text', async () => {
  const sheets = salaryReportSheets([{ name: '=1+1', email: 'test@example.com', financeClear: 0 }, { name: 'Мария', financeClear: 0 }])
  const workbook = await createWorkbook(sheets, { gte: '2026-12-01', lte: '2026-12-16' })
  const bytes = await workbook.xlsx.writeBuffer()
  const { default: ExcelJS } = await import('exceljs')
  const loaded = new ExcelJS.Workbook()
  await loaded.xlsx.load(bytes)
  const sheet = loaded.getWorksheet('Расчёт чистой')
  assert.equal(sheet.getCell('A1').value, '=1+1 · Период: 01.12.2026 — 16.12.2026')
  assert.equal(sheet.getCell('A1').type, ExcelJS.ValueType.String)
  assert.equal(sheet.getCell('C1').isMerged, true)
  assert.equal(sheet.getCell('A18').value, 'Мария · Период: 01.12.2026 — 16.12.2026')
  assert.equal(sheet.getCell('A19').value, 'Метрика')
  assert.equal(sheet.getCell('A20').value, 'Сумма холдов, ₽')
  assert.equal(sheet.autoFilter, undefined)
  assert.equal(sheet.getCell('A3').value, 'Сумма холдов, ₽')
  assert.equal(sheet.getCell('B3').value, 0)
  assert.equal(sheet.getCell('C7').value, 'Сумма холдов × 50%')
  const daily = await createWorkbook(sheets, { gte: '2026-12-16', lte: '2026-12-16' })
  assert.equal(daily.worksheets[0].getCell('A1').value, '=1+1 · День: 16.12.2026')
})

test('ROP export maps nested conversions and handles empty and missing data', () => {
  const sheets = ropReportSheets({ cardsData: { countCalls: 10, countLeads: 2, countTargets: 1, clear: -100 },
    summaryCards: [{ key: 'countCalls', title: 'Звонки' }], dailyDynamics: [],
    lidorubsData: [{ name: 'Итого', conversion: { callLead: 20 }, clear: -100 }],
    brokersData: [{ broker: null }] })
  assert.equal(sheets.length, 5)
  assert.deepEqual(sheets[0].rows[1], ['Чистая прибыль', -100, 0, 0])
  assert.equal(sheets[1].rows[0][1], 50)
  assert.equal(sheets[3].rows[0][sheets[3].headers.indexOf('Лид / звонки, %')], 20)
  assert.equal(sheets[4].rows[0][0], 'Не передано брокеру')
})

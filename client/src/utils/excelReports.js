const number = value => Number.isFinite(Number(value)) ? Number(value) : 0
const formatDate = value => value.split('-').reverse().join('.')
const periodLabel = ({ gte, lte }) => gte === lte
  ? `День: ${formatDate(gte)}`
  : `Период: ${formatDate(gte)} — ${formatDate(lte)}`
const valueAt = (row, key) => key.split('.').reduce((value, part) => value?.[part], row)

export async function createWorkbook(sheets, period) {
  const { default: ExcelJS } = await import('exceljs')
  const workbook = new ExcelJS.Workbook()
  for (const { name, headers, rows, widths, blocks } of sheets) {
    const sheet = workbook.addWorksheet(name)
    const headerRows = []
    if (blocks) {
      for (const [index, block] of blocks.entries()) {
        if (index) sheet.addRow([])
        const heading = sheet.addRow([`${block.employee} · ${periodLabel(period)}`])
        sheet.mergeCells(heading.number, 1, heading.number, headers.length)
        heading.font = { bold: true, size: 13, color: { argb: 'FF1E293B' } }
        heading.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } }
        heading.height = 36
        headerRows.push(sheet.addRow(headers))
        for (const values of block.rows) {
          const row = sheet.addRow(values)
          row.height = 32
          if (values[0] === 'Чистая, ₽') {
            row.font = { bold: true }
            row.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } }
          }
        }
      }
    } else {
      sheet.addRow([`Период: ${period.gte} — ${period.lte}`])
      headerRows.push(sheet.addRow(headers))
      sheet.addRows(rows)
      sheet.views = [{ state: 'frozen', ySplit: 2 }]
      sheet.autoFilter = { from: { row: 2, column: 1 }, to: { row: Math.max(2, sheet.rowCount), column: headers.length } }
    }
    sheet.columns.forEach((column, index) => { column.width = widths?.[index] || (index === 0 ? 30 : 22) })
    for (const row of headerRows) {
      row.font = { bold: true, color: { argb: 'FFFFFFFF' } }
      row.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF475569' } }
    }
    sheet.eachRow((row, index) => {
      row.alignment = { vertical: 'top', wrapText: true }
      if (index > 2) row.eachCell(cell => { if (typeof cell.value === 'number') cell.numFmt = '#,##0.00' })
    })
  }
  return workbook
}

export async function downloadReport(sheets, period, prefix) {
  const workbook = await createWorkbook(sheets, period)
  const buffer = await workbook.xlsx.writeBuffer()
  const url = URL.createObjectURL(new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `${prefix}_${period.gte}_${period.lte}.xlsx`
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function salaryReportSheets(users) {
  const blocks = []
  for (const user of users.filter(user => user.email !== 'total@total.com')) {
    const hold = number(user.sumHold)
    const income = hold * 0.5
    const expenses = [income * 0.07, number(user.totalMinutesOnLine) * 1.7, number(user.countCalls) * 0.6,
      number(user.ropSalary), number(user.baseMinuse), income * 0.15, number(user.countHolds) * 130, number(user.salary)]
    const calculated = income - expenses.reduce((sum, amount) => sum + amount, 0)
    const netFormula = 'Сумма Свят − налог − минуты − звонки − ЗП РОПа − базовый минус − ЗП брокера − бонус брокера − ЗП лидоруба'
    const metrics = [
      ['Сумма холдов, ₽', hold, 'Сумма холдов за период'],
      ['Холды, шт.', number(user.countHolds), 'Количество холдов за период'],
      ['Минуты на линии', number(user.totalMinutesOnLine), 'Общая длительность звонков в секундах / 60'],
      ['Звонки, шт.', number(user.countCalls), 'Количество звонков за период'],
      ['Сумма Свят, ₽', income, 'Сумма холдов × 50%'],
      ['Налог, ₽', expenses[0], 'Сумма Свят × 7%'],
      ['Расходы на минуты, ₽', expenses[1], 'Минуты на линии × 1,7 ₽'],
      ['Расходы на звонки, ₽', expenses[2], 'Звонки × 0,6 ₽'],
      ['ЗП РОПа, ₽', expenses[3], 'Сумма дневных долей: 4000 ₽ / число сотрудников; в субботу и воскресенье — 0'],
      ['Базовый минус, ₽', expenses[4], 'Сумма дневных долей: 5000 ₽ / число сотрудников'],
      ['ЗП брокера, ₽', expenses[5], 'Сумма Свят × 15%'],
      ['Бонус брокера, ₽', expenses[6], 'Холды × 130 ₽'],
      ['ЗП лидоруба, ₽', expenses[7], 'Сумма зарплат за период из зарплатной (без отдельного бонуса)'],
      ['Чистая, ₽', number(user.financeClear), netFormula]
    ]
    // Salary is rounded per day by the API; historical stored totals can also differ.
    if (Math.abs(number(user.financeClear) - calculated) >= 0.005) {
      metrics.push(['Чистая по значениям отчёта, ₽', calculated, netFormula],
        ['Разница с сохранённой чистой, ₽', number(user.financeClear) - calculated,
          'Чистая − чистая по значениям отчёта. Возможны округления зарплаты или отличия сохранённых расчётов.'])
    }
    blocks.push({ employee: user.name || user.email || 'Сотрудник', rows: metrics })
  }
  return [{ name: 'Расчёт чистой', headers: ['Метрика', 'Значение', 'Краткая формула'], blocks, widths: [34, 22, 95] }]
}

export function ropReportSheets({ cardsData, lidorubsData, brokersData, dailyDynamics, summaryCards }) {
  const metrics = [...summaryCards.map(({ key, title }) => [key, title]), ['clear', 'Чистая прибыль']]
  const table = (name, columns, data) => ({ name, headers: columns.map(([, label]) => label),
    rows: data.map(row => columns.map(([key], index) => index === 0 ? (valueAt(row, key) || (key === 'broker' ? 'Не передано брокеру' : '')) : number(valueAt(row, key)))) })
  const calls = [['countCalls', 'Звонки'], ['countMissedCalls', 'Пропущенные'], ['countCallsWithMan', 'Разговоры с человеком'], ['countCallsResultReCall', 'Перезвонить']]
  const statuses = [['countCreated', 'В работе'], ['countBreaked', 'Обрыв связи'], ['countInvalid', 'Нецелевой']]
  const percent = (data, numerator, denominator) => number(data?.[denominator]) > 0 ? Math.round(number(data?.[numerator]) / number(data[denominator]) * 1000) / 10 : 0
  return [
    { name: 'Сводка', headers: ['Метрика', 'Значение', 'Предыдущий период', 'Изменение, %'],
      rows: metrics.map(([key, title]) => [title, number(cardsData[key]), number(cardsData.prevValues?.[key]), number(cardsData.percent?.[`${key}Percent`])]) },
    { name: 'Конверсии', headers: ['Метрика', 'Значение, %', 'Предыдущий период, %', 'Изменение, п.п.'],
      rows: [['Лид → целевой', 'countTargets', 'countLeads'], ['Целевой → передано брокеру', 'countResidence', 'countTargets'], ['Передано брокеру → Холд', 'countHold', 'countResidence']].map(([title, numerator, denominator]) => {
        const current = percent(cardsData, numerator, denominator)
        const previous = percent(cardsData.prevValues, numerator, denominator)
        return [title, current, previous, Math.round((current - previous) * 10) / 10]
      }) },
    table('Динамика по дням', [['date', 'Дата'], ...calls.filter(([key]) => key !== 'countMissedCalls'), ['countLeads', 'Лиды'], ['countTargets', 'Целевые'], ['countHold', 'Холд'], ...statuses], dailyDynamics),
    table('Сотрудники', [['name', 'Сотрудник'], ...calls, ['countLeads', 'Лиды'], ['countTargets', 'Целевые'], ['countHolds', 'Холд'], ...statuses,
      ['conversion.callLead', 'Лид / звонки, %'], ['conversion.leadTarget', 'Целевой / лиды, %'], ['conversion.targetHold', 'Холд / целевые, %'],
      ['sumHold', 'Сумма холдов, ₽'], ['salary', 'Зарплата, ₽'], ['clear', 'Чистая, ₽']], lidorubsData),
    table('Брокеры', [['broker', 'Брокер'], ['countLeads', 'Получено лидов'], ['countHold', 'Холд'], ...statuses,
      ['conversion.holdPercent', 'Холд, %'], ['conversion.breakedPercent', 'Обрыв связи, %'], ['conversion.invalidPercent', 'Нецелевой, %'], ['sumHold', 'Сумма холдов, ₽']], brokersData)
  ]
}

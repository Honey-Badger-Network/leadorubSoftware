export const LEAD_GROUPS = [
  { key: 'all', label: 'Все лиды' }, { key: 'unique', label: 'Уникальные' },
  { key: 'targets', label: 'Целевые по ОКК' }, { key: 'holds', label: 'Лиды с холдом' },
  { key: 'targetHolds', label: 'Целевые с холдом' },
  { key: 'inProgress', label: 'В работе / ожидании' }, { key: 'callback', label: 'Перезвон' },
  { key: 'closedWithoutHold', label: 'Завершены без холда' },
  { key: 'noBrokerFeedback', label: 'Нет информации от брокера' }
]
export const TABLE_METRICS = [
  ...LEAD_GROUPS.map(group => ({ ...group, group: group.key })),
  { key: 'countHolds', label: 'Холдов всего', group: 'holds' },
  { key: 'holdAmount', label: 'Сумма холдов', group: 'holds', money: true }
]
const text = (value, fallback) => String(value || '').trim() || fallback
export const offerLabel = value => text(value, 'Без оффера')
const number = value => Number.isFinite(Number(value)) ? Number(value) : 0
const isHold = lead => number(lead.countHold) > 0

// Same outcome rules as analytics of bases.
function outcome(lead) {
  const comment = `${lead.commentOKK || ''} ${lead.residenceStatus || ''}`.toLowerCase()
  if (/нет обратн|не ответил брокер|нет ответа брокер|без обратной связи/.test(comment)) return 'noBrokerFeedback'
  if (/перезвон|перезв|повторн.*звон|callback/.test(comment)) return 'callback'
  if (/заверш|отказ|не актуал|не заинтерес|закрыт/.test(comment) || ['refused', 'invalid'].includes(lead.residenceStatus)) return 'closedWithoutHold'
  return 'inProgress'
}

function leadContexts(lead, dimension) {
  if (dimension === 'employee') return [[text(lead.userName, 'Лидоруб не указан'), lead]]
  if (dimension === 'base') return [[text(lead.leadProject, 'База не указана'), lead]]
  const offers = Array.isArray(lead.offersList) ? lead.offersList.filter(offer => offer && typeof offer === 'object') : []
  if (!offers.length) return [[dimension === 'broker' ? text(lead.broker, 'Брокер не указан') : offerLabel(), lead]]
  const groups = new Map()
  for (const offer of offers) {
    const name = dimension === 'broker' ? text(offer.broker || lead.broker, 'Брокер не указан') : offerLabel(offer.offerName)
    if (!groups.has(name)) groups.set(name, [])
    groups.get(name).push(offer)
  }
  return [...groups].map(([name, items]) => {
    const holds = items.filter(offer => ['hold', 'confirmed', 'refused'].includes(offer.status))
    const status = holds[0]?.status || (items.some(offer => offer.status === 'created') ? 'created' : items[0]?.status) || lead.residenceStatus
    return [name, { ...lead, offersList: items, countHold: holds.length,
      price: holds.reduce((sum, offer) => sum + number(offer.price), 0), residenceStatus: status,
      broker: dimension === 'broker' ? name : [...new Set(items.map(offer => offer.broker || lead.broker).filter(Boolean))].join(', ') }]
  })
}

export function buildLeadTables(leads, dimension) {
  const groups = new Map()
  for (const lead of leads) {
    if (!lead || typeof lead !== 'object') continue
    for (const [name, row] of leadContexts(lead, dimension)) {
      if (!groups.has(name)) groups.set(name, [])
      groups.get(name).push(row)
    }
  }
  return [...groups].map(([name, rows]) => {
    const buckets = Object.fromEntries(LEAD_GROUPS.map(group => [group.key, []]))
    buckets.all = rows
    for (const row of rows) {
      if (row.isUniquePhone === true) buckets.unique.push(row)
      if (isHold(row)) buckets.holds.push(row)
      if (row.statusOKK !== true) continue
      buckets.targets.push(row)
      buckets[isHold(row) ? 'targetHolds' : outcome(row)].push(row)
    }
    const reasons = new Map()
    for (const row of buckets.targets.filter(row => !isHold(row))) {
      const reason = text(row.commentOKK, 'Причина не указана')
      if (!reasons.has(reason)) reasons.set(reason, [])
      reasons.get(reason).push(row)
    }
    return { name, buckets, ...Object.fromEntries(LEAD_GROUPS.map(group => [group.key, buckets[group.key].length])),
      countHolds: rows.reduce((sum, row) => sum + number(row.countHold), 0),
      holdAmount: rows.reduce((sum, row) => sum + number(row.price), 0),
      reasons: [...reasons].map(([name, leads]) => ({ name, leads })).sort((a, b) => b.leads.length - a.leads.length) }
  }).sort((a, b) => b.targets - a.targets || b.all - a.all || a.name.localeCompare(b.name, 'ru'))
}

export async function loadReportLeads(dispatch, period) {
  const response = await dispatch('getDataList', { col: 'api/leads/get', params: { gte: period[0], lte: period[1] } })
  if (!Array.isArray(response?.leads)) throw new Error('Не удалось получить список лидов')
  return response.leads
}

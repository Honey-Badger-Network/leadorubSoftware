const LABELS = Object.freeze({
  hold: 'Холд',
  invalid: 'Нецелевой',
  breaked: 'Обрыв связи',
  confirmed: 'Подтверждён',
  created: 'В работе',
  refused: 'Отказ'
})

// Translate only presentation; API filters and saved values retain their codes.
export function leadStatusLabel(status) {
  const value = String(status ?? '').trim()
  return Object.hasOwn(LABELS, value.toLowerCase()) ? LABELS[value.toLowerCase()] : value || 'Не указан'
}

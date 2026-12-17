<template>
  <el-card class="outcomes" shadow="never">
    <header class="outcomes-heading">
      <div><h2>Лиды по сотрудникам, базам и брокерам</h2><p>Нажмите на показатель — откроется таблица лидов за выбранный период.</p></div>
      <el-button :loading="loading" @click="fetchLeads">Обновить</el-button>
    </header>
    <el-tabs v-model="dimension" class="outcomes-tabs">
      <el-tab-pane label="Лидорубы" name="employee" />
      <el-tab-pane label="Базы" name="base" />
      <el-tab-pane label="Брокеры" name="broker" />
      <el-tab-pane label="Офферы" name="offer" />
    </el-tabs>
    <div class="outcomes-toolbar"><span>{{ reportPeriod }} · {{ leads.length }} лидов</span><el-input v-model="search" placeholder="Найти в таблице" clearable aria-label="Поиск по названию" /></div>
    <el-alert v-if="error" :title="error" type="error" show-icon :closable="false" />
    <el-table v-else :data="rows" v-loading="loading" stripe border max-height="650" :empty-text="loading ? 'Загрузка…' : 'Нет лидов за выбранный период'">
      <el-table-column prop="name" :label="dimensionLabel" min-width="200" fixed="left">
        <template #default="{ row }"><button type="button" class="table-link table-link--name" @click="openDetails(row, 'all')">{{ row.name }}</button></template>
      </el-table-column>
      <el-table-column v-for="metric in metrics" :key="metric.key" :prop="metric.key" :label="metric.label" min-width="145" align="center" sortable>
        <template #default="{ row }"><button type="button" class="metric-button" :class="{ 'metric-button--zero': !row[metric.key] }" :aria-label="`${row.name}: ${metric.label} — ${row[metric.key]}. Показать лиды`" @click="openDetails(row, metric.group)">{{ metric.money ? money(row[metric.key]) : row[metric.key] }}</button></template>
      </el-table-column>
      <el-table-column label="Частые причины без холда" min-width="260">
        <template #default="{ row }"><div class="outcomes-reasons"><button v-for="reason in row.reasons.slice(0, 3)" :key="reason.name" type="button" class="table-link table-link--reason" @click="openReason(row, reason)">{{ reason.name }} <span class="reason-count">{{ reason.leads.length }}</span></button><span v-if="!row.reasons.length">—</span></div></template>
      </el-table-column>
    </el-table>
    <p class="outcomes-note">Показатели считаются по записям лидов, как в аналитике баз. «Уникальные» — отметка уникальности лида. Работа, перезвон, завершение и отсутствие информации относятся к целевым без холда и определяются по статусам и комментариям ОКК. У брокеров и офферов учитываются их собственные холды.</p>

    <el-drawer v-model="detailsVisible" :title="activeRow?.name || 'Лиды'" size="min(1200px, 96vw)" destroy-on-close>
      <template v-if="activeRow">
        <div class="detail-heading"><div><h3>{{ reasonName || activeGroupLabel }}</h3><p>{{ detailLeads.length }} записей · {{ reportPeriod }}</p></div><el-button :disabled="!detailLeads.length" @click="copyPhones">Копировать номера</el-button></div>
        <el-select v-model="detailGroup" class="detail-select" aria-label="Группа лидов" @change="reasonName = ''; reasonLeads = null">
          <el-option v-for="group in groups" :key="group.key" :value="group.key" :label="`${group.label} · ${activeRow.buckets[group.key].length}`" />
        </el-select>
        <button v-if="reasonName" type="button" class="table-link" @click="reasonName = ''; reasonLeads = null">Показать все целевые</button>
        <el-table :data="pagedLeads" stripe empty-text="В этой группе нет лидов">
          <el-table-column prop="date" label="Дата" width="110" />
          <el-table-column prop="phone" label="Телефон" min-width="145" />
          <el-table-column prop="userName" label="Лидоруб" min-width="145" />
          <el-table-column prop="broker" label="Брокер" min-width="145" />
          <el-table-column prop="leadProject" label="База" min-width="140" />
          <el-table-column label="Статус" min-width="170"><template #default="{ row }"><el-tag size="small" :type="statusType(row.residenceStatus)">{{ statusLabel(row.residenceStatus) }}</el-tag><small>{{ row.statusOKK ? 'Целевой по ОКК' : 'Не отмечен целевым' }}</small></template></el-table-column>
          <el-table-column label="Холды" min-width="120"><template #default="{ row }">{{ row.countHold || 0 }}<small>{{ money(row.price) }}</small></template></el-table-column>
          <el-table-column label="Офферы" min-width="210"><template #default="{ row }"><span v-if="!validOffers(row).length" class="empty-offer">Без оффера</span><div v-for="(offer, index) in validOffers(row)" :key="index">{{ offerLabel(offer.offerName) }} · {{ statusLabel(offer.status) }}</div></template></el-table-column>
          <el-table-column label="Комментарий ОКК / причина" min-width="250"><template #default="{ row }">{{ row.commentOKK || 'Комментарий не указан' }}</template></el-table-column>
        </el-table>
        <el-pagination v-if="detailLeads.length > 25" v-model:current-page="detailPage" :page-size="25" :total="detailLeads.length" layout="prev, pager, next, total" class="detail-pagination" />
      </template>
    </el-drawer>
  </el-card>
</template>

<script>
import { ElMessage } from 'element-plus'
import { LEAD_GROUPS, TABLE_METRICS, buildLeadTables, loadReportLeads, offerLabel } from '@/utils/ropLeadTables'

export default {
  props: { period: { type: Array, required: true } },
  data: () => ({ dimension: 'employee', leads: [], loading: false, error: '', requestId: 0,
    search: '', reportPeriod: '', groups: LEAD_GROUPS, metrics: TABLE_METRICS,
    detailsVisible: false, activeRow: null, detailGroup: 'all', detailPage: 1, reasonName: '', reasonLeads: null }),
  computed: {
    dimensionLabel() { return { employee: 'Лидоруб', base: 'База', broker: 'Брокер', offer: 'Оффер' }[this.dimension] },
    rows() { return buildLeadTables(this.leads, this.dimension).filter(row => row.name.toLocaleLowerCase('ru').includes(this.search.trim().toLocaleLowerCase('ru'))) },
    activeGroupLabel() { return LEAD_GROUPS.find(group => group.key === this.detailGroup)?.label || '' },
    detailLeads() { return this.reasonLeads || this.activeRow?.buckets[this.detailGroup] || [] },
    pagedLeads() { return this.detailLeads.slice((this.detailPage - 1) * 25, this.detailPage * 25) }
  },
  watch: {
    period: { handler: 'fetchLeads', immediate: true, deep: true },
    dimension() { this.detailsVisible = false; this.activeRow = null; this.search = '' },
    detailGroup() { this.detailPage = 1 },
    reasonLeads() { this.detailPage = 1 }
  },
  beforeUnmount() { this.requestId++ },
  methods: {
    offerLabel,
    money(value) { return new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 2 }).format(Number(value) || 0) },
    validOffers(row) { return Array.isArray(row.offersList) ? row.offersList.filter(offer => offer && typeof offer === 'object') : [] },
    statusLabel(status) { return { hold: 'Холд', confirmed: 'Подтверждён', refused: 'Отказ', invalid: 'Нецелевой', breaked: 'Обрыв связи', created: 'В работе' }[status] || status || 'Не указан' },
    statusType(status) { return { hold: 'success', confirmed: 'warning', refused: 'danger', invalid: 'danger', breaked: 'primary', created: 'info' }[status] || 'info' },
    async fetchLeads() {
      const id = ++this.requestId
      this.detailsVisible = false; this.activeRow = null; this.leads = []; this.error = ''; this.reportPeriod = ''
      if (!this.period?.[0] || !this.period?.[1] || this.period[0] > this.period[1]) { this.loading = false; return }
      const period = [...this.period]
      this.loading = true
      try {
        const leads = await loadReportLeads(this.$store.dispatch.bind(this.$store), period)
        if (id !== this.requestId) return
        this.leads = leads
        this.reportPeriod = period[0] === period[1] ? period[0] : period.join(' — ')
      } catch (error) {
        if (id === this.requestId) this.error = error.response?.data?.msg || error.message || 'Не удалось загрузить лиды'
      } finally { if (id === this.requestId) this.loading = false }
    },
    openDetails(row, group) { this.activeRow = row; this.detailGroup = group; this.detailPage = 1; this.reasonName = ''; this.reasonLeads = null; this.detailsVisible = true },
    openReason(row, reason) { this.openDetails(row, 'targets'); this.reasonName = reason.name; this.reasonLeads = reason.leads },
    async copyPhones() {
      const phones = [...new Set(this.detailLeads.map(lead => String(lead.phone || '').trim()).filter(Boolean))]
      try { await navigator.clipboard.writeText(phones.join('\n')); ElMessage.success(`Скопировано номеров: ${phones.length}`) }
      catch { ElMessage.error('Браузер не разрешил копирование') }
    }
  }
}
</script>

<style scoped>
.outcomes { min-width: 0; border-radius: 18px; }
.outcomes-heading, .outcomes-toolbar, .detail-heading { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
.outcomes h2 { margin: 0 0 8px; font-size: 24px; }
.outcomes p, .outcomes-toolbar, .detail-heading p { color: var(--el-text-color-secondary); line-height: 1.6; }
.outcomes-toolbar { align-items: center; margin-bottom: 18px; flex-wrap: wrap; }
.outcomes-toolbar .el-input { width: 260px; }
.outcomes-reasons { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; }
.table-link, .metric-button { font: inherit; cursor: pointer; color: var(--el-text-color-primary); border: 1px solid transparent; transition: background-color .15s, border-color .15s; }
.table-link { padding: 5px 7px; border-radius: 6px; background: transparent; text-align: left; white-space: normal; line-height: 1.5; }
.table-link--name { font-weight: 600; }
.table-link--reason { color: var(--el-text-color-regular); }
.metric-button { min-width: 44px; padding: 6px 12px; border-radius: 8px; background: var(--el-fill-color-light); font-weight: 600; font-variant-numeric: tabular-nums; }
.metric-button--zero { color: var(--el-text-color-placeholder); background: transparent; font-weight: 400; }
.table-link:hover, .metric-button:hover { background: var(--el-fill-color); border-color: var(--el-border-color); }
.table-link:focus-visible, .metric-button:focus-visible { outline: 2px solid var(--el-text-color-secondary); outline-offset: 2px; }
.reason-count { display: inline-block; padding: 0 6px; border-radius: 5px; background: var(--el-fill-color); font-size: 12px; font-variant-numeric: tabular-nums; }
.empty-offer { color: var(--el-text-color-secondary); }
.outcomes-tabs :deep(.el-tabs__item.is-active), .outcomes-tabs :deep(.el-tabs__item:hover) { color: var(--el-text-color-primary); }
.outcomes-tabs :deep(.el-tabs__active-bar) { background-color: var(--el-text-color-primary); }
.outcomes-tabs :deep(.el-tabs__item.is-active) { font-weight: 700; }
.outcomes-note { margin: 18px 0 0; font-size: 12px; }
.detail-heading h3 { margin: 0; }.detail-heading p { font-size: 13px; }
.detail-select { width: min(100%, 360px); margin-bottom: 18px; }
.detail-pagination { margin-top: 18px; overflow-x: auto; }
small { display: block; color: var(--el-text-color-secondary); margin-top: 5px; }
@media (max-width: 600px) { .outcomes-heading, .detail-heading { flex-direction: column; } }
</style>

<template>
  <div class="analytics-page">
    <PageHeader eyebrow="Аналитика" title="Аналитика баз" description="Сравнивайте отдачу баз и находите точки роста в работе с лидами.">
      <template #actions><el-button :disabled="!projects.length || isLoading" @click="exportToExcel"><el-icon><Download /></el-icon><span>Выгрузить отчёт</span></el-button></template>
    </PageHeader>

    <section class="filter-panel">
      <form class="filters" @submit.prevent="fetchProjectsAnalytics">
        <label><span>Дата начала</span><el-input v-model="gte" type="date" :disabled="isLoading" /></label>
        <label><span>Дата окончания</span><el-input v-model="lte" type="date" :disabled="isLoading" /></label>
        <label class="user-filter"><span>Лидоруб</span><el-select v-model="selectedUserName" filterable clearable placeholder="Все сотрудники" :disabled="isLoading"><el-option v-for="user in users" :key="user.name" :label="user.name" :value="user.name" /></el-select></label>
        <el-button type="primary" native-type="submit" :loading="isLoading">Показать</el-button>
      </form>
      <div class="period-shortcuts"><span>Период:</span><button v-for="period in periods" :key="period.days" type="button" :disabled="isLoading" @click="selectPeriod(period.days)">{{ period.label }}</button></div>
    </section>

    <el-alert v-if="errorMessage" :title="errorMessage" type="error" show-icon :closable="false" />
    <template v-if="hasRequested">
      <div class="report-caption"><span>{{ reportPeriod }}<template v-if="reportUser"> · {{ reportUser }}</template></span><span>{{ projects.length }} баз в отчёте</span></div>
      <el-alert v-if="coverage && coverage.days < coverage.expectedDays" title="Данные звонков неполные" :description="`Полностью загружено ${coverage.days} из ${coverage.expectedDays} дней. Суммы расходов и стоимость результата могут быть неполными.`" type="warning" show-icon :closable="false" />
      <el-alert v-if="reportUser" title="Фильтр сотрудника применяется к лидам. Звонки и расходы относятся ко всей базе; стоимость результата скрыта." type="info" :closable="false" />
      <section class="overview" v-loading="isLoading">
        <article><span>Целевые по ОКК</span><strong>{{ number(totals.countTargets) }}</strong><small>из {{ number(totals.countLeads) }} лидов</small></article>
        <article><span>Лиды с холдом</span><strong>{{ number(totals.holdLeads) }}</strong><small>{{ number(totals.countHolds) }} холдов всего</small></article>
        <article><span>Сумма холдов</span><strong>{{ money(totals.holdAmount) }}</strong><small>по данным лидов</small></article>
        <article><span>Расходы на звонки</span><strong>{{ money(totals.totalCost) }}</strong><small>{{ number(totals.countCalls) }} вызовов</small></article>
      </section>

      <section class="comparison">
        <header class="comparison-heading"><div><h2>Сравнение баз</h2><p>Результаты обзвона и стоимость привлечения по каждой базе.</p></div><el-input v-model="search" clearable placeholder="Найти базу" :prefix-icon="Search" aria-label="Поиск базы" /></header>
        <div class="table-toolbar"><div class="view-tabs" role="group" aria-label="Показатели карточек"><button v-for="tab in tabs" :key="tab.key" :class="{ active: view === tab.key }" :aria-pressed="view === tab.key" @click="changeView(tab.key)">{{ tab.label }}</button></div><span>{{ filteredProjects.length }} / {{ projects.length }}</span></div>
        <div v-loading="isLoading" class="project-cards">
          <article v-for="project in filteredProjects" :key="project.projectName" class="project-card">
            <header class="project-card-heading">
              <div class="project-icon"><el-icon><DataAnalysis /></el-icon></div>
              <div class="project-title">
                <span>БАЗА / ПРОЕКТ</span>
                <button class="base-name" @click="openDetails(project, 'all')">{{ project.projectName }}</button>
                <div class="project-call-count">Звонков: <strong>{{ number(project.countCalls) }}</strong></div>
              </div>
              <span class="conversion-badge">{{ project.countLeads ? number(project.countTargets / project.countLeads * 100) + '% целевых' : 'Нет лидов' }}</span>
            </header>
            <div v-if="view === 'efficiency'" class="efficiency-body">
              <div class="result-metrics">
                <button v-for="metric in visibleMetrics.slice(0, 3)" :key="metric.key" class="result-metric" @click="openDetails(project, metric.group)">
                  <span>{{ metric.label }}</span><strong>{{ displayMetric(project, metric) }}</strong>
                </button>
              </div>
              <div class="finance-rows">
                <div v-for="metric in visibleMetrics.slice(3, 5)" :key="metric.key" class="finance-row">
                  <span>{{ metric.label }}</span>
                  <button v-if="metric.group" @click="openDetails(project, metric.group)">{{ displayMetric(project, metric) }}</button>
                  <strong v-else>{{ displayMetric(project, metric) }}</strong>
                </div>
              </div>
              <div class="unit-costs">
                <button v-for="metric in visibleMetrics.slice(5)" :key="metric.key" @click="openDetails(project, metric.group)">
                  <span>{{ metric.label }}</span><strong>{{ displayMetric(project, metric) }}</strong>
                </button>
              </div>
            </div>
            <div v-else class="metric-rows">
              <div v-for="metric in visibleMetrics" :key="metric.key" class="metric-row" :class="'metric-row--' + metric.key">
                <span><i v-if="view === 'outcomes'" class="status-dot" />{{ metric.label }}</span>
                <button v-if="metric.group" @click="openDetails(project, metric.group)">{{ displayMetric(project, metric) }}<span aria-hidden="true">↗</span></button>
                <strong v-else>{{ displayMetric(project, metric) }}</strong>
              </div>
            </div>
            <footer class="project-card-footer"><span>{{ number(project.countLeads) }} лидов в базе</span><el-button link type="primary" @click="openDetails(project, 'all')">Открыть лиды →</el-button></footer>
          </article>
          <el-empty v-if="!filteredProjects.length && !isLoading" description="По выбранным условиям базы не найдены" class="cards-empty" />
        </div>
        <footer class="table-note"><template v-if="view === 'outcomes'">Категории определены по статусам и комментариям ОКК. Причину завершения смотрите в списке лидов.</template><template v-else-if="view === 'efficiency'">Стоимость результата = расходы на звонки / число целевых или холдов. Сумма холдов не равна прибыли. Закупка базы и другие расходы здесь не учтены.</template><template v-else>Контакты и разговоры показаны по сохранённой статистике звонков.</template></footer>
      </section>
    </template>
    <section v-else class="placeholder"><el-icon><DataAnalysis /></el-icon><h2>Какие базы дают результат?</h2><p>Выберите период, чтобы сравнить целевые лиды, холды и расходы.</p><el-button type="primary" @click="selectPeriod(7)">Показать последние 7 дней</el-button></section>

    <el-drawer v-model="detailsVisible" size="min(1000px, 96vw)" :title="activeProject?.projectName || 'Лиды базы'" destroy-on-close>
      <template v-if="activeProject">
        <div class="detail-heading"><div><span>Лиды базы</span><h3>{{ activeGroupLabel }}</h3></div><el-button :disabled="!detailLeads.length" @click="copyPhones">Копировать номера</el-button></div>
        <el-select v-model="detailGroup" class="detail-select" aria-label="Группа лидов"><el-option v-for="group in detailGroups" :key="group.key" :value="group.key" :label="group.label + ' · ' + leadsForGroup(activeProject, group.key).length" /></el-select>
        <p class="detail-count">{{ detailLeads.length }} записей · {{ reportPeriod }}</p>
        <el-table :data="pagedLeads" empty-text="В этой группе нет лидов" stripe>
          <el-table-column prop="date" label="Дата" width="110" />
          <el-table-column prop="phone" label="Телефон" min-width="145" />
          <el-table-column prop="userName" label="Лидоруб" min-width="145" />
          <el-table-column label="Статус" min-width="155"><template #default="{ row }"><el-tag size="small" :type="statusType(row.residenceStatus)">{{ statusLabel(row.residenceStatus) }}</el-tag><small class="base-subtitle">{{ row.statusOKK ? 'Целевой по ОКК' : 'Не отмечен целевым' }}</small></template></el-table-column>
          <el-table-column label="Холды" width="120" align="right"><template #default="{ row }">{{ number(row.countHold) }}<small class="base-subtitle">{{ money(row.price) }}</small></template></el-table-column>
          <el-table-column prop="commentOKK" label="Комментарий ОКК / причина" min-width="240"><template #default="{ row }">{{ row.commentOKK || 'Комментарий не указан' }}</template></el-table-column>
        </el-table>
        <el-pagination v-if="detailLeads.length > 25" v-model:current-page="detailPage" :page-size="25" :total="detailLeads.length" layout="prev, pager, next" class="detail-pagination" />
      </template>
    </el-drawer>
  </div>
</template>

<script>
import dayjs from 'dayjs'
import { ElMessage } from 'element-plus'
import { DataAnalysis, Download, Search } from '@element-plus/icons-vue'

const GROUPS = [
  { key: 'all', label: 'Все лиды' }, { key: 'unique', label: 'Уникальные переводы' },
  { key: 'targets', label: 'Целевые по ОКК' }, { key: 'holds', label: 'Лиды с холдом' },
  { key: 'inProgress', label: 'Ещё в работе' }, { key: 'callback', label: 'Назначен перезвон' },
  { key: 'closedWithoutHold', label: 'Завершены без холда' }, { key: 'noBrokerFeedback', label: 'Нет обратной связи брокера' }
]
const METRICS = {
  efficiency: [
    { key: 'countTargets', label: 'Целевые', group: 'targets' },
    { key: 'holdLeads', label: 'Лиды с холдом', group: 'holds' },
    { key: 'countHolds', label: 'Кол-во холдов', group: 'holds' },
    { key: 'holdAmount', label: 'Сумма холдов', money: true, group: 'holds' },
    { key: 'totalCost', label: 'Расходы на звонки', money: true },
    { key: 'costPerTarget', label: 'Цена целевого', money: true, group: 'targets' },
    { key: 'costPerHold', label: 'Цена холда', money: true, group: 'holds' }
  ],
  calls: [
    { key: 'countContacts', label: 'Уник. контакты' }, { key: 'countCalls', label: 'Вызовы' },
    { key: 'realConversations', label: 'Разговоры' }, { key: 'uniqueTransfers', label: 'Уник. переводы', group: 'unique' },
    { key: 'countLeads', label: 'Лиды', group: 'all' }, { key: 'countTargets', label: 'Целевые', group: 'targets' }
  ],
  outcomes: GROUPS.slice(4).map(group => ({ key: group.key, label: group.label, group: group.key }))
}
const ALL_METRICS = [...new Map(Object.values(METRICS).flat().map(metric => [metric.key, metric])).values()]

export default {
  name: 'AnalyticsBase',
  components: { DataAnalysis, Download },
  data() {
    return {
      Search, gte: dayjs().subtract(6, 'day').format('YYYY-MM-DD'), lte: dayjs().format('YYYY-MM-DD'),
      selectedUserName: '', users: [], projects: [], coverage: null, hasRequested: false, isLoading: false, errorMessage: '',
      search: '', view: 'efficiency', sort: { prop: 'countTargets', order: 'descending' },
      reportPeriod: '', reportUser: '', detailsVisible: false, activeProject: null, detailGroup: 'all', detailPage: 1,
      detailGroups: GROUPS, periods: [{ days: 1, label: 'Сегодня' }, { days: 7, label: '7 дней' }, { days: 30, label: '30 дней' }],
      tabs: [{ key: 'efficiency', label: 'Эффективность' }, { key: 'calls', label: 'Обзвон' }, { key: 'outcomes', label: 'Целевые без холда' }]
    }
  },
  mounted() { this.fetchUsers() },
  watch: { detailGroup() { this.detailPage = 1 } },
  computed: {
    visibleMetrics() { return METRICS[this.view] },
    filteredProjects() {
      const rows = this.projects.filter(row => row.projectName.toLocaleLowerCase('ru').includes(this.search.trim().toLocaleLowerCase('ru')))
      const { prop, order } = this.sort
      if (!prop || !order) return rows
      return rows.sort((a, b) => {
        if (a[prop] == null) return b[prop] == null ? 0 : 1
        if (b[prop] == null) return -1
        const comparison = prop === 'projectName' ? a[prop].localeCompare(b[prop], 'ru') : a[prop] - b[prop]
        return order === 'ascending' ? comparison : -comparison
      })
    },
    totals() { return this.projects.reduce((sum, row) => { for (const key of Object.keys(sum)) sum[key] += row[key] || 0; return sum }, { countTargets: 0, countLeads: 0, holdLeads: 0, countHolds: 0, holdAmount: 0, totalCost: 0, countCalls: 0 }) },
    activeGroupLabel() { return GROUPS.find(group => group.key === this.detailGroup)?.label || '' },
    detailLeads() { return this.activeProject ? this.leadsForGroup(this.activeProject, this.detailGroup) : [] },
    pagedLeads() { return this.detailLeads.slice((this.detailPage - 1) * 25, this.detailPage * 25) }
  },
  methods: {
    numeric(value) { const result = Number(value); return Number.isFinite(result) ? result : 0 },
    number(value) { return new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 }).format(this.numeric(value)) },
    money(value) { return value == null ? '—' : new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 2 }).format(this.numeric(value)) },
    displayMetric(row, metric) { return metric.money ? this.money(row[metric.key]) : this.number(row[metric.key]) },
    statusLabel(status) { return { hold: 'Холд', confirmed: 'Подтверждён', refused: 'Отказ', invalid: 'Нецелевой', breaked: 'Обрыв связи', created: 'В работе' }[status] || status || 'Не указан' },
    statusType(status) { return { hold: 'success', confirmed: 'warning', refused: 'danger', invalid: 'danger', breaked: 'primary', created: 'info' }[status] || 'info' },
    changeView(view) { this.view = view; this.sort = { prop: 'countTargets', order: 'descending' } },
    selectPeriod(days) { this.gte = dayjs().subtract(days - 1, 'day').format('YYYY-MM-DD'); this.lte = dayjs().format('YYYY-MM-DD'); this.fetchProjectsAnalytics() },
    normalizeProject(project, index, user) {
      const row = { ...project, projectName: project.name || project.projectName || `Без названия ${index + 1}`, leads: Array.isArray(project.leads) ? project.leads : [], leadsByOutcome: project.leadsByOutcome || {} }
      for (const metric of ALL_METRICS) row[metric.key] = this.numeric(project[metric.key])
      row.holdLeads = row.leads.filter(lead => Number(lead.countHold) > 0).length
      for (const group of GROUPS.slice(4)) row[group.key] = this.leadsForGroup(row, group.key).length
      row.costPerTarget = !user && row.countTargets ? row.totalCost / row.countTargets : null
      row.costPerHold = !user && row.countHolds ? row.totalCost / row.countHolds : null
      return row
    },
    async fetchProjectsAnalytics() {
      if (this.isLoading) return
      if (!this.gte || !this.lte || this.gte > this.lte) return ElMessage.warning('Укажите корректный период')
      const params = { gte: this.gte, lte: this.lte, ...(this.selectedUserName ? { userName: this.selectedUserName } : {}) }
      this.isLoading = true; this.errorMessage = ''; this.detailsVisible = false
      try {
        const response = await this.$store.dispatch('getDataList', { col: 'api/bases/analytics', params })
        this.projects = (response.data || []).map((project, index) => this.normalizeProject(project, index, params.userName))
        this.coverage = response.coverage || null
        this.reportPeriod = `${dayjs(params.gte).format('DD.MM.YYYY')} — ${dayjs(params.lte).format('DD.MM.YYYY')}`
        this.reportUser = params.userName || ''; this.hasRequested = true
      } catch (error) { this.errorMessage = error.response?.data?.msg || error.message || 'Не удалось получить отчёт' }
      finally { this.isLoading = false }
    },
    async fetchUsers() {
      try {
        const response = await this.$store.dispatch('getDataList', { col: 'api/users/getList' })
        this.users = (response.data || []).filter(user => user?.name).sort((a, b) => a.name.localeCompare(b.name, 'ru'))
      } catch { this.users = [] }
    },
    leadsForGroup(project, group) {
      if (group === 'all') return project.leads
      if (group === 'targets') return project.leads.filter(lead => lead.statusOKK === true)
      if (group === 'holds') return project.leads.filter(lead => Number(lead.countHold) > 0)
      if (group === 'unique') return project.leads.filter(lead => lead.isUniquePhone === true)
      return Array.isArray(project.leadsByOutcome[group]) ? project.leadsByOutcome[group] : []
    },
    openDetails(project, group) { this.activeProject = project; this.detailGroup = group; this.detailPage = 1; this.detailsVisible = true },
    async copyPhones() {
      const phones = [...new Set(this.detailLeads.map(lead => String(lead.phone || '').trim()).filter(Boolean))]
      try { await navigator.clipboard.writeText(phones.join('\n')); ElMessage.success(`Скопировано номеров: ${phones.length}`) }
      catch { ElMessage.error('Браузер не разрешил копирование') }
    },
    exportToExcel() {
      const escape = value => String(value ?? '—').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
      const rows = [['База', ...ALL_METRICS.map(metric => metric.label)], ...this.filteredProjects.map(row => [row.projectName, ...ALL_METRICS.map(metric => row[metric.key])])]
      const table = rows.map(row => `<tr>${row.map(cell => `<td>${escape(cell)}</td>`).join('')}</tr>`).join('')
      const blob = new Blob([`\ufeff<html><head><meta charset="UTF-8"></head><body><h3>Аналитика баз</h3><p>${escape(this.reportPeriod)} ${escape(this.reportUser)}</p><table border="1">${table}</table></body></html>`], { type: 'application/vnd.ms-excel;charset=utf-8' })
      const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = 'analytics-bases.xls'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000)
    }
  }
}
</script>

<style scoped>
.analytics-page {
  --analytics-accent: #5263cc;
  --analytics-tint: color-mix(in srgb, var(--analytics-accent) 6%, var(--el-bg-color));
  max-width: 1440px;
  margin: 0 auto;
  padding-bottom: 36px;
  color: var(--el-text-color-primary);
}
.analytics-page button { font: inherit; }
.analytics-page :deep(.el-input__wrapper), .analytics-page :deep(.el-select__wrapper) { min-height: 38px; border-radius: 8px; }
.filter-panel { padding: 20px 24px 14px; margin-bottom: 22px; background: var(--el-bg-color); border: 1px solid var(--el-border-color-lighter); border-radius: 14px; }
.filters { display: grid; grid-template-columns: minmax(150px, 1fr) minmax(150px, 1fr) minmax(200px, 1.5fr) auto; align-items: end; gap: 16px; }
.filters label { display: grid; gap: 8px; min-width: 0; }
.filters label > span { font-size: 12px; font-weight: 500; color: var(--el-text-color-secondary); }
.filters > .el-button { height: 38px; min-width: 116px; border-radius: 8px; }
.period-shortcuts { display: flex; align-items: center; gap: 12px; margin-top: 12px; font-size: 12px; color: var(--el-text-color-secondary); }
.period-shortcuts button { padding: 4px 0; border: 0; background: none; color: var(--el-text-color-regular); cursor: pointer; }
.period-shortcuts button:hover { color: var(--analytics-accent); }
.report-caption { display: flex; justify-content: space-between; gap: 12px; margin: 0 2px 12px; font-size: 12px; color: var(--el-text-color-secondary); }
.analytics-page :deep(.el-alert) { margin-bottom: 16px; }
.overview { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); margin: 16px 0 30px; border: 1px solid var(--el-border-color-lighter); border-radius: 14px; background: var(--el-bg-color); overflow: hidden; }
.overview article { position: relative; padding: 22px 24px; min-width: 0; }
.overview article + article::before { content: ''; position: absolute; left: 0; top: 24px; bottom: 24px; width: 1px; background: var(--el-border-color-lighter); }
.overview span { display: block; font-size: 12px; color: var(--el-text-color-regular); }
.overview strong { display: block; font-size: clamp(20px, 1.8vw, 28px); font-weight: 650; letter-spacing: -.6px; margin: 12px 0 7px; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.overview small { color: var(--el-text-color-secondary); font-size: 11px; }
.comparison-heading { display: flex; align-items: center; justify-content: space-between; gap: 20px; margin-bottom: 18px; }
.comparison-heading h2 { font-size: 19px; font-weight: 650; margin: 0 0 6px; }
.comparison-heading p { font-size: 12px; margin: 0; color: var(--el-text-color-secondary); }
.comparison-heading > .el-input { width: 260px; flex-shrink: 0; }
.table-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 20px; }
.table-toolbar > span { font-size: 12px; color: var(--el-text-color-secondary); white-space: nowrap; }
.view-tabs { display: flex; gap: 4px; padding: 4px; border: 1px solid var(--el-border-color-lighter); border-radius: 10px; background: var(--el-fill-color); }
.view-tabs button { padding: 9px 16px; font-size: 12px; font-weight: 550; border: 0; border-radius: 7px; background: none; color: var(--el-text-color-secondary); cursor: pointer; white-space: nowrap; }
.view-tabs button.active { background: var(--el-bg-color); color: var(--el-text-color-primary); box-shadow: 0 1px 5px #18264312; }
.project-cards { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: stretch; gap: 22px; min-height: 180px; }
.project-card { display: flex; flex-direction: column; min-width: 0; overflow: hidden; background: var(--el-bg-color); border: 1px solid var(--el-border-color-lighter); border-radius: 16px; box-shadow: 0 3px 12px #18264304; transition: border-color .2s, box-shadow .2s; container-type: inline-size; }
.project-card:hover { border-color: var(--el-border-color); box-shadow: 0 6px 20px #18264309; }
.project-card-heading { display: flex; align-items: center; gap: 12px; padding: 24px 24px 20px; }
.project-icon { display: grid; place-items: center; width: 42px; height: 42px; flex-shrink: 0; border: 1px solid color-mix(in srgb, var(--analytics-accent) 12%, transparent); border-radius: 12px; background: var(--analytics-tint); color: var(--analytics-accent); font-size: 20px; }
.project-title { flex: 1; min-width: 0; }
.project-title > span { display: block; font-size: 9px; font-weight: 600; letter-spacing: 1.1px; color: var(--el-text-color-secondary); margin-bottom: 5px; }
.base-name { display: block; padding: 0; border: 0; background: none; color: var(--el-text-color-primary); text-align: left; cursor: pointer; overflow-wrap: anywhere; }
.project-title .base-name { font-size: 17px; font-weight: 650; line-height: 1.35; letter-spacing: -.25px; }
.project-call-count { margin-top: 7px; color: var(--el-text-color-secondary); font-size: 12px; }
.project-call-count strong { color: var(--el-text-color-regular); font-weight: 600; font-variant-numeric: tabular-nums; }
.conversion-badge { padding: 6px 9px; border-radius: 7px; background: var(--el-fill-color-light); color: var(--el-text-color-regular); font-size: 10px; white-space: nowrap; }
.efficiency-body { padding: 0 24px 24px; }
.result-metrics { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); padding: 18px 0 22px; border-bottom: 1px solid var(--el-border-color-lighter); }
.result-metric { display: flex; flex-direction: column; align-items: flex-start; gap: 10px; min-width: 0; padding: 0 16px; border: 0; background: none; text-align: left; color: var(--el-text-color-primary); cursor: pointer; }
.result-metric:first-child { padding-left: 0; }
.result-metric + .result-metric { border-left: 1px solid var(--el-border-color-lighter); }
.result-metric > span { font-size: 11px; color: var(--el-text-color-secondary); }
.result-metric strong { font-size: 29px; font-weight: 650; letter-spacing: -.7px; line-height: 1.15; font-variant-numeric: tabular-nums; }
.result-metric:first-child strong { color: var(--analytics-accent); }
.result-metric:hover strong, .finance-row button:hover { color: var(--analytics-accent); }
.finance-rows { display: grid; gap: 14px; padding: 22px 0; }
.finance-row { display: flex; align-items: baseline; justify-content: space-between; flex-wrap: wrap; gap: 6px 16px; }
.finance-row > span { color: var(--el-text-color-secondary); font-size: 12px; }
.finance-row strong, .finance-row button { padding: 0; border: 0; background: none; color: var(--el-text-color-primary); font-size: 15px; font-weight: 550; font-variant-numeric: tabular-nums; white-space: nowrap; }
.finance-row button { cursor: pointer; }
.unit-costs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); border-radius: 10px; background: var(--analytics-tint); }
.unit-costs button { min-width: 0; border: 0; background: none; text-align: left; padding: 15px 16px; color: var(--el-text-color-primary); cursor: pointer; }
.unit-costs button + button { border-left: 1px solid color-mix(in srgb, var(--analytics-accent) 10%, transparent); }
.unit-costs span { display: block; margin-bottom: 8px; font-size: 11px; color: var(--el-text-color-secondary); }
.unit-costs strong { font-size: 19px; font-weight: 600; letter-spacing: -.3px; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.unit-costs button:hover strong { color: var(--analytics-accent); }
.metric-rows { display: grid; gap: 0; padding: 0 24px 18px; }
.metric-row { display: flex; justify-content: space-between; align-items: center; gap: 14px; min-height: 56px; padding: 13px 0; }
.metric-row + .metric-row { border-top: 1px solid var(--el-border-color-lighter); }
.metric-row > span { display: flex; align-items: center; gap: 10px; font-size: 12px; color: var(--el-text-color-regular); }
.metric-row > strong, .metric-row > button { border: 0; background: none; padding: 0; font-size: 18px; font-weight: 600; font-variant-numeric: tabular-nums; color: var(--el-text-color-primary); white-space: nowrap; }
.metric-row > button { cursor: pointer; }
.metric-row > button > span { font-size: 12px; margin-left: 10px; color: var(--el-text-color-placeholder); }
.metric-row > button:hover { color: var(--analytics-accent); }
.status-dot { width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0; background: #8d98af; }
.metric-row--inProgress .status-dot { background: #6575cf; }.metric-row--callback .status-dot { background: #d7a24a; }.metric-row--noBrokerFeedback .status-dot { background: #c97b6d; }
.project-card-footer { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px; margin-top: auto; padding: 14px 24px; border-top: 1px solid var(--el-border-color-lighter); }
.project-card-footer > span { font-size: 11px; color: var(--el-text-color-secondary); }
.project-card-footer :deep(.el-button) { font-size: 12px; color: var(--analytics-accent); }
.cards-empty { grid-column: 1 / -1; }
.table-note { padding: 18px 2px; color: var(--el-text-color-secondary); font-size: 11px; line-height: 1.7; max-width: 900px; }
.placeholder { padding: 65px 20px; text-align: center; border: 1px dashed var(--el-border-color); border-radius: 14px; background: var(--el-bg-color); }
.placeholder > .el-icon { font-size: 35px; color: var(--analytics-accent); }
.placeholder h2 { font-size: 20px; }.placeholder p { color: var(--el-text-color-secondary); font-size: 14px; margin-bottom: 24px; }
.base-subtitle { display: block; margin-top: 5px; font-size: 11px; color: var(--el-text-color-secondary); }
.detail-heading { display: flex; justify-content: space-between; align-items: center; gap: 15px; margin-bottom: 20px; }
.detail-heading span, .detail-count { font-size: 12px; color: var(--el-text-color-secondary); }
.detail-heading h3 { margin: 6px 0 0; font-size: 21px; }.detail-select { width: min(100%, 360px); }.detail-pagination { margin-top: 18px; justify-content: flex-end; }
button:focus-visible { outline: 2px solid var(--analytics-accent); outline-offset: 3px; }
@container (max-width: 420px) { .project-card-heading { flex-wrap: wrap; }.conversion-badge { margin-left: 54px; }.result-metric { padding: 0 10px; }.result-metric > span { min-height: 28px; }.unit-costs strong { font-size: 17px; } }
@media (max-width: 1150px) { .project-cards { grid-template-columns: 1fr; }.overview { grid-template-columns: repeat(2, minmax(0, 1fr)); }.overview article:nth-child(3), .overview article:nth-child(4) { border-top: 1px solid var(--el-border-color-lighter); }.overview article:nth-child(3)::before { display: none; }.filters { grid-template-columns: 1fr 1fr; } }
@media (max-width: 600px) { .filter-panel { padding: 16px; }.filters { gap: 12px; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }.comparison-heading { flex-direction: column; align-items: stretch; }.comparison-heading > .el-input { width: 100%; }.view-tabs { min-width: 0; overflow-x: auto; }.view-tabs button { padding: 9px 10px; }.table-toolbar > span { display: none; }.overview article { padding: 16px; }.overview strong { font-size: 21px; }.overview span { min-height: 28px; }.project-cards { gap: 16px; }.project-card-heading { padding: 20px 18px 12px; }.efficiency-body { padding: 0 18px 20px; }.metric-rows { padding: 0 18px 18px; }.project-card-footer { padding: 12px 18px; }.report-caption { flex-wrap: wrap; }.detail-heading { flex-direction: column; align-items: flex-start; } }
</style>

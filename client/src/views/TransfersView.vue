<template>
  <div class="transfers-page">
    <PageHeader eyebrow="База данных" title="Переводы" description="Лиды источников и оферы из резиденции." />
    <PagePanel compact class="transfers-filter-panel">
      <el-date-picker v-model="dateRange" type="daterange" range-separator="—" start-placeholder="С даты" end-placeholder="По дату" format="DD.MM.YYYY" value-format="YYYY-MM-DD" />
    </PagePanel>
    <PagePanel title="Список переводов" class="transfers-results">
      <el-tabs v-model="activeTab">
        <el-tab-pane label="Лиды" name="leads">
          <div class="transfers-filters">
        <el-input v-if="activeTab === 'leads'" v-model="leadSearch" clearable placeholder="Поиск лидов: телефон или проект" />
        <el-select v-if="activeTab !== 'holds'" v-model="leadUserFilter" clearable filterable placeholder="Все лидорубы"><el-option v-for="user in users" :key="user._id" :label="user.name" :value="user._id" /></el-select>
        <el-select v-model="leadOkkFilter" clearable placeholder="Любой статус ОКК"><el-option label="Целевой" :value="true" /><el-option label="Нецелевой" :value="false" /></el-select>
      </div>
          <el-table v-loading="loading" :data="leads" row-key="_id" class="transfers-table">
            <el-table-column prop="date" label="Дата" width="125" />
            <el-table-column prop="time" label="Время" width="115" />
            <el-table-column prop="phone" label="Телефон" min-width="160" />
            <el-table-column prop="platformName" label="Платформа" width="130" />
            <el-table-column label="Лидоруб" min-width="170"><template #default="{ row }">{{ row.lidorub?.name || 'Не найден' }}</template></el-table-column>
            <el-table-column label="Ранг" width="130"><template #default="{ row }">{{ row.lidorub?.rankName || '—' }}</template></el-table-column>
            <el-table-column prop="leadProject" label="Проект" min-width="180" />
            <el-table-column label="Уникальность" width="135"><template #default="{ row }"><el-tag :type="row.isUnique ? 'success' : 'warning'">{{ row.isUnique ? 'Уникальный' : 'Повтор' }}</el-tag></template></el-table-column>
            <el-table-column label="Состояние уникальности" prop="uniqueState" min-width="190" />
            <el-table-column label="Последний звонок" min-width="150"><template #default="{ row }">{{ row.lastPhoneCalled === 'first' ? 'Первый лид' : row.lastPhoneCalled || '—' }}</template></el-table-column>
            <el-table-column label="Цена лида" width="130" align="right"><template #default="{ row }">{{ Number(row.leadSalaryPrice || 0).toLocaleString('ru-RU') }} ₽</template></el-table-column>
            <el-table-column label="ОКК" width="120"><template #default="{ row }"><el-tag :type="row.statusOKK ? 'success' : 'info'">{{ row.statusOKK ? 'Целевой' : 'Не проверен' }}</el-tag></template></el-table-column>
          </el-table>
        </el-tab-pane>
        <el-tab-pane label="Холды" name="holds">
          <div class="transfers-filters">
            <el-input v-model="holdSearch" clearable placeholder="Поиск холдов: офер, брокер или статус" />
            <el-select v-model="holdUserFilter" clearable filterable placeholder="Все лидорубы"><el-option v-for="user in users" :key="user._id" :label="user.name" :value="user._id" /></el-select>
            <el-select v-model="holdBrokerFilter" clearable filterable placeholder="Все брокеры"><el-option v-for="broker in brokers" :key="broker" :label="broker" :value="broker" /></el-select>
            <el-select v-model="holdStatusFilter" clearable placeholder="Все статусы Residence"><el-option v-for="status in residenceStatuses" :key="status" :label="status" :value="status" /></el-select>
            <el-select v-model="holdSyncFilter" clearable placeholder="Все типы холдов"><el-option label="Обычные" :value="false" /><el-option label="MS после сверки" :value="true" /></el-select>
          </div>
          <el-table v-loading="loading" :data="holds" row-key="_id" class="transfers-table">
            <el-table-column prop="offerName" label="Офер" min-width="220" />
            <el-table-column label="Дата и время" width="190"><template #default="{ row }">{{ formatDateTime(row.startedAt) }}</template></el-table-column>
            <el-table-column prop="broker" label="Брокер" min-width="180" />
            <el-table-column label="Статус" width="150"><template #default="{ row }"><el-tag :type="holdStatusType(row.residenceStatus)">{{ row.residenceStatus }}</el-tag></template></el-table-column>
            <el-table-column label="Сумма офера" width="160" align="right"><template #default="{ row }">{{ Number(row.price || 0).toLocaleString('ru-RU') }} ₽</template></el-table-column>
            <el-table-column label="Телефон" min-width="170"><template #default="{ row }"><el-tag v-if="row.isAfterSync" size="small" type="warning">{{ row.phone }}</el-tag><template v-else>{{ row.phone }}</template></template></el-table-column>
            <el-table-column label="Лид" min-width="170"><template #default="{ row }">{{ row.lead?.phone || 'Не найден' }} <el-tag v-if="row.isAfterSync" size="small" type="warning">MS</el-tag></template></el-table-column>
            <el-table-column label="Дата лида" width="125"><template #default="{ row }">{{ row.lead?.date || '—' }}</template></el-table-column>
            <el-table-column label="Лидоруб" min-width="170"><template #default="{ row }">{{ row.lidorub?.name || row.lead?.lidorub?.name || 'Не найден' }}</template></el-table-column>
            <el-table-column label="Ранг" width="130"><template #default="{ row }">{{ row.lidorub?.rankName || row.lead?.lidorub?.rankName || '—' }}</template></el-table-column>
            <el-table-column label="Действие" width="120" fixed="right"><template #default="{ row }"><el-button size="small" @click="openHoldEditor(row)">Редактировать</el-button></template></el-table-column>
          </el-table>
        </el-tab-pane>
        <el-tab-pane label="ОКК" name="okk">
          <div class="transfers-filters">
            <el-input v-model="okkSearch" clearable placeholder="Поиск ОКК: телефон, проект или комментарий" />
            <el-select v-model="leadUserFilter" clearable filterable placeholder="Все лидорубы"><el-option v-for="user in users" :key="user._id" :label="user.name" :value="user._id" /></el-select>
            <el-select v-model="leadOkkFilter" clearable placeholder="Любой статус ОКК"><el-option label="Целевой" :value="true" /><el-option label="Нецелевой" :value="false" /></el-select>
          </div>
          <el-table v-loading="loading" :data="okkLeads" row-key="_id" class="transfers-table">
            <el-table-column prop="date" label="Дата" width="125" />
            <el-table-column prop="time" label="Время" width="115" />
            <el-table-column prop="phone" label="Телефон" min-width="155" />
            <el-table-column prop="platformName" label="Платформа" width="130" />
            <el-table-column label="Лидоруб" min-width="170"><template #default="{ row }">{{ row.lidorub?.name || 'Не найден' }}</template></el-table-column>
            <el-table-column label="Ранг" width="120"><template #default="{ row }">{{ row.lidorub?.rankName || '—' }}</template></el-table-column>
            <el-table-column label="Статус ОКК" width="140"><template #default="{ row }"><el-tag :type="row.statusOKK ? 'success' : 'danger'">{{ row.statusOKK ? 'Целевой' : 'Нецелевой' }}</el-tag></template></el-table-column>
            <el-table-column prop="commentOKK" label="Комментарий ОКК" min-width="200" show-overflow-tooltip />
            <el-table-column label="Аудио" min-width="190"><template #default="{ row }"><div class="audio-list"><audio v-for="(url, index) in row.audioUrls || []" :key="index" :src="url" controls preload="none" /></div></template></el-table-column>
            <el-table-column label="Изменён" width="100"><template #default="{ row }">{{ row.isEdited ? 'Да' : 'Нет' }}</template></el-table-column>
            <el-table-column label="Действие" width="120" fixed="right"><template #default="{ row }"><el-button size="small" @click="openOkkEditor(row)">Изменить</el-button></template></el-table-column>
          </el-table>
        </el-tab-pane>
      </el-tabs>
    </PagePanel>
    <el-dialog v-model="okkEditorVisible" title="Редактирование лида ОКК" width="520px">
      <el-form v-if="editingOkkLead" label-position="top">
        <el-form-item label="Лидоруб"><el-select v-model="editingOkkLead.lidorubName" filterable><el-option v-for="user in users" :key="user._id" :label="user.name" :value="user.name" /></el-select></el-form-item>
        <el-form-item label="ЗП за лида"><el-input-number v-model="editingOkkLead.leadSalaryPrice" :min="0" :precision="0" controls-position="right" /></el-form-item>
        <el-form-item label="Статус ОКК"><el-switch v-model="editingOkkLead.statusOKK" active-text="Целевой" inactive-text="Нецелевой" /></el-form-item>
        <el-form-item label="Комментарий ОКК"><el-input v-model="editingOkkLead.commentOKK" type="textarea" :rows="4" /></el-form-item>
        <el-form-item label="Отредактирован вручную"><el-checkbox v-model="editingOkkLead.isEdited">Зафиксировать ручное изменение</el-checkbox></el-form-item>
      </el-form>
      <template #footer><el-button @click="okkEditorVisible = false">Отмена</el-button><el-button type="primary" :loading="savingOkk" @click="saveOkkLead">Сохранить</el-button></template>
    </el-dialog>
    <el-dialog v-model="holdEditorVisible" title="Редактирование холда" width="560px">
      <el-form v-if="editingHold" label-position="top">
        <el-form-item label="Имя офера"><el-input v-model="editingHold.offerName" /></el-form-item>
        <el-form-item label="Лидоруб"><el-select v-model="editingHold.lidorubName" filterable placeholder="Выберите лидоруб"><el-option v-for="user in users" :key="user._id" :label="user.name" :value="user.name" /></el-select></el-form-item>
        <el-form-item label="Брокер"><el-select v-model="editingHold.broker" filterable allow-create><el-option v-for="broker in brokers" :key="broker" :label="broker" :value="broker" /></el-select></el-form-item>
        <el-form-item label="Сумма офера"><el-input-number v-model="editingHold.price" :min="0" :precision="2" controls-position="right" /></el-form-item>
        <el-form-item label="Статус Residence"><el-select v-model="editingHold.residenceStatus"><el-option v-for="status in residenceStatuses" :key="status" :label="status" :value="status" /></el-select></el-form-item>
      </el-form>
      <template #footer><el-button @click="holdEditorVisible = false">Отмена</el-button><el-button type="primary" :loading="savingHold" @click="saveHold">Сохранить</el-button></template>
    </el-dialog>
  </div>
</template>

<script>
import dayjs from 'dayjs'
import { ElMessage } from 'element-plus'

export default {
  data() {
    const today = dayjs().format('YYYY-MM-DD')
    return { activeTab: 'leads', gte: today, lte: today, leadSearch: '', holdSearch: '', okkSearch: '', leadUserFilter: '', leadOkkFilter: null, holdUserFilter: '', holdBrokerFilter: '', holdStatusFilter: '', holdSyncFilter: null, brokers: [], residenceStatuses: ['created', 'hold', 'confirmed', 'refused', 'invalid', 'breaked'], leads: [], holds: [], okkLeads: [], users: [], loading: false, savingOkk: false, okkEditorVisible: false, editingOkkLead: null, holdEditorVisible: false, savingHold: false, editingHold: null, fetchTimer: null }
  },
  computed: {
    dateRange: {
      get() { return [this.gte, this.lte] },
      set(value) { this.gte = value?.[0] || ''; this.lte = value?.[1] || '' }
    }
  },
  watch: {
    activeTab() { this.queueFetch() },
    gte() { this.queueFetch() },
    lte() { this.queueFetch() },
    leadSearch() { if (this.activeTab === 'leads') this.queueFetch() },
    holdSearch() { if (this.activeTab === 'holds') this.queueFetch() },
    okkSearch() { if (this.activeTab === 'okk') this.queueFetch() },
    leadUserFilter() { if (this.activeTab !== 'holds') this.queueFetch() },
    leadOkkFilter() { if (this.activeTab !== 'holds') this.queueFetch() },
    holdUserFilter() { if (this.activeTab === 'holds') this.queueFetch() },
    holdBrokerFilter() { if (this.activeTab === 'holds') this.queueFetch() },
    holdStatusFilter() { if (this.activeTab === 'holds') this.queueFetch() },
    holdSyncFilter() { if (this.activeTab === 'holds') this.queueFetch() }
  },
  methods: {
    queueFetch() {
      clearTimeout(this.fetchTimer)
      this.fetchTimer = setTimeout(() => this.fetchActiveTab(), 250)
    },
    async fetchActiveTab() {
      if (!this.gte || !this.lte) return
      this.loading = true
      try {
        const isLeads = this.activeTab === 'leads'
        const response = await this.$store.dispatch('getDataList', {
          col: isLeads ? 'api/transfers/leads' : this.activeTab === 'holds' ? 'api/transfers/holds' : 'api/transfers/okk-leads',
          params: {
            gte: this.gte,
            lte: this.lte,
            search: isLeads ? this.leadSearch : this.activeTab === 'holds' ? this.holdSearch : this.okkSearch,
            lidorub: this.activeTab === 'holds' ? this.holdUserFilter : this.leadUserFilter,
            statusOKK: this.activeTab === 'holds' ? undefined : this.leadOkkFilter,
            broker: this.activeTab === 'holds' ? this.holdBrokerFilter : undefined,
            residenceStatus: this.activeTab === 'holds' ? this.holdStatusFilter : undefined,
            afterSync: this.activeTab === 'holds' ? this.holdSyncFilter : undefined
          }
        })
        if (isLeads) this.leads = response.leads || []
        else if (this.activeTab === 'holds') this.holds = response.holds || []
        else this.okkLeads = response.leads || []
      } catch (error) {
        console.error('Ошибка загрузки переводов:', error)
      } finally { this.loading = false }
    },
    formatDateTime(value) {
      return value ? dayjs(value).format('DD.MM.YYYY HH:mm') : '—'
    },
    openOkkEditor(row) {
      this.editingOkkLead = { _id: row._id, lidorubName: row.lidorub?.name || '', leadSalaryPrice: Number(row.leadSalaryPrice) || 0, statusOKK: Boolean(row.statusOKK), commentOKK: row.commentOKK || '', isEdited: Boolean(row.isEdited) }
      this.okkEditorVisible = true
      this.$store.dispatch('getDataList', { col: 'api/users/getList' }).then(response => { this.users = response.data || [] })
    },
    openHoldEditor(row) {
      this.editingHold = { _id: row._id, offerName: row.offerName || '', lidorubName: row.lidorub?.name || row.lead?.lidorub?.name || '', broker: row.broker || '', price: Number(row.price) || 0, residenceStatus: row.residenceStatus || 'created' }
      this.holdEditorVisible = true
    },
    async saveHold() {
      this.savingHold = true
      try {
        await this.$store.dispatch('updateDataList', { col: `api/transfers/holds/${this.editingHold._id}`, data: this.editingHold })
        ElMessage.success('Холд обновлён')
        this.holdEditorVisible = false
        await this.fetchActiveTab()
      } catch (error) { ElMessage.error(error.response?.data?.msg || error.message) }
      finally { this.savingHold = false }
    },
    async saveOkkLead() {
      this.savingOkk = true
      try {
        await this.$store.dispatch('updateDataList', { col: `api/transfers/okk-leads/${this.editingOkkLead._id}`, data: this.editingOkkLead })
        ElMessage.success('Лид ОКК обновлён')
        this.okkEditorVisible = false
        await this.fetchActiveTab()
      } catch (error) { ElMessage.error(error.response?.data?.msg || error.message) }
      finally { this.savingOkk = false }
    },
    holdStatusType(status) {
      return ({ invalid: 'danger', hold: 'success', breaked: 'primary', created: 'info', confirmed: 'warning' })[status] || 'info'
    }
  },
  async mounted() {
    const [usersResult, brokerResult] = await Promise.allSettled([
      this.$store.dispatch('getDataList', { col: 'api/users/getList' }),
      this.$store.dispatch('getDataList', { col: 'api/residence/brokersList' })
    ])
    this.users = usersResult.status === 'fulfilled' ? usersResult.value.data || [] : []
    this.brokers = brokerResult.status === 'fulfilled' ? (brokerResult.value.brokers || []).map(item => item.name).filter(Boolean) : []
    await this.fetchActiveTab()
  }
}
</script>

<style scoped>
.transfers-page { display:flex; flex-direction:column; gap:14px; }
.transfers-filter-panel { padding:16px 20px !important; }
.transfers-filters { display:flex; flex-wrap:wrap; gap:10px; align-items:center; margin:4px 0 22px; }
.transfers-filters :deep(.el-input) { width:280px; max-width:100%; }
.transfers-filters :deep(.el-select) { width:210px; max-width:100%; }
.transfers-filters :deep(.el-input__wrapper), .transfers-filters :deep(.el-select__wrapper), .transfers-filters :deep(.el-button) { min-height:38px; height:38px; border-radius:8px; }
.transfers-table { width:100%; }
.audio-list { display:flex; flex-direction:column; gap:5px; }
.audio-list audio { width:175px; height:34px; }
@media (max-width:760px) { .transfers-filters :deep(.el-input), .transfers-filters :deep(.el-select) { width:100%; } }
</style>

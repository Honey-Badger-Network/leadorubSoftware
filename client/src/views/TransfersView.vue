<template>
  <div class="transfers-page">
    <PageHeader eyebrow="База данных" title="Переводы" description="Лиды источников и оферы из резиденции." />
    <PagePanel compact class="transfers-filter-panel">
      <el-date-picker v-model="dateRange" type="daterange" range-separator="—" start-placeholder="С даты" end-placeholder="По дату" format="DD.MM.YYYY" value-format="YYYY-MM-DD" />
    </PagePanel>
    <PagePanel title="Список переводов" class="transfers-results">
      <el-tabs v-model="activeTab">
        <el-tab-pane label="Лиды" name="leads">
          <div v-if="isAdmin" class="leads-tab-actions">
            <el-button class="create-lead-button" @click="openManualLeadDialog">+ Лид</el-button>
          </div>
          <div class="transfers-filters">
        <el-input v-if="activeTab === 'leads'" v-model="leadSearch" clearable placeholder="Поиск лидов: телефон или проект" />
        <el-select v-if="activeTab !== 'holds'" v-model="leadUserFilter" clearable filterable placeholder="Все лидорубы"><el-option v-for="user in users" :key="user._id" :label="user.name" :value="user._id" /></el-select>
        <el-select v-model="leadOkkFilter" clearable placeholder="Любой статус ОКК"><el-option label="Целевой" :value="true" /><el-option label="Нецелевой" :value="false" /></el-select>
      </div>
          <el-table v-loading="loading" :data="leads" row-key="_id" class="transfers-table">
            <el-table-column label="Дата и время" width="130">
              <template #default="{ row }">
                <div class="lead-date-time">
                  <span>{{ row.date || '—' }}</span>
                  <small v-if="row.time">{{ row.time }}</small>
                </div>
              </template>
            </el-table-column>
            <el-table-column prop="phone" label="Телефон" min-width="160" />
            <el-table-column prop="platformName" label="Платформа" width="130" />
            <el-table-column label="Лидоруб" min-width="170"><template #default="{ row }">{{ row.lidorub?.name || 'Не найден' }}</template></el-table-column>
            <el-table-column label="Статус ОКК" width="140">
              <template #default="{ row }">
                <el-tag v-if="typeof row.statusOKK === 'boolean'" :type="row.statusOKK ? 'success' : 'danger'">
                  {{ row.statusOKK ? 'Целевой' : 'Нецелевой' }}
                </el-tag>
                <span v-else>—</span>
              </template>
            </el-table-column>
            <el-table-column label="Изменён" width="100" align="center">
              <template #default="{ row }">
                <el-icon v-if="row.isEdited" class="edited-icon edited-icon--yes" role="img" aria-label="Изменён" title="Изменён"><Check /></el-icon>
                <el-icon v-else class="edited-icon edited-icon--no" role="img" aria-label="Не изменён" title="Не изменён"><Close /></el-icon>
              </template>
            </el-table-column>
            <el-table-column prop="leadProject" label="Проект" min-width="180" />
            <el-table-column label="Уникальность" width="135"><template #default="{ row }"><el-tag :type="row.isUnique ? 'success' : 'warning'">{{ row.isUnique ? 'Уникальный' : 'Повтор' }}</el-tag></template></el-table-column>
            <el-table-column label="Состояние уникальности" prop="uniqueState" min-width="190" />
            <el-table-column label="Последний звонок" min-width="150"><template #default="{ row }">{{ row.lastPhoneCalled === 'first' ? 'Первый лид' : row.lastPhoneCalled || '—' }}</template></el-table-column>
            <el-table-column label="Цена лида" width="130" align="right"><template #default="{ row }">{{ Number(row.leadSalaryPrice || 0).toLocaleString('ru-RU') }} ₽</template></el-table-column>
            <el-table-column label="Холды" width="100" align="center" fixed="right">
              <template #default="{ row }">
                <el-button size="small" :aria-label="'Холды лида ' + row.phone" @click="openLeadHolds(row)">Открыть</el-button>
              </template>
            </el-table-column>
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
            <el-table-column label="Статус" width="150"><template #default="{ row }"><el-tag :type="holdStatusType(row.residenceStatus)">{{ holdStatusLabel(row.residenceStatus) }}</el-tag></template></el-table-column>
            <el-table-column label="Сумма офера" width="160" align="right"><template #default="{ row }">{{ Number(row.price || 0).toLocaleString('ru-RU') }} ₽</template></el-table-column>
            <el-table-column label="Лид" min-width="220">
              <template #default="{ row }">
                <el-tag v-if="row.isAfterSync" size="small" type="warning">
                  {{ row.phone }}
                </el-tag>
                <span v-else>{{ row.lead?.phone || 'Не найден' }}</span>
              </template>
            </el-table-column>
            <el-table-column label="Дата лида" width="125"><template #default="{ row }">{{ row.lead?.date || '—' }}</template></el-table-column>
            <el-table-column label="Лидоруб" min-width="170"><template #default="{ row }">{{ row.lidorub?.name || row.lead?.lidorub?.name || 'Не найден' }}</template></el-table-column>
            <el-table-column v-if="isAdmin" label="Действия" width="105" fixed="right"><template #default="{ row }"><div class="row-actions"><el-button circle size="small" aria-label="Редактировать холд" title="Редактировать" @click="openHoldEditor(row)"><el-icon><Edit /></el-icon></el-button><el-button circle size="small" type="danger" plain aria-label="Удалить холд" title="Удалить" @click="confirmDeleteHold(row)"><el-icon><Delete /></el-icon></el-button></div></template></el-table-column>
          </el-table>
        </el-tab-pane>
        <el-tab-pane v-if="isAdmin" label="ОКК" name="okk">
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
            <el-table-column label="Аудио" width="145">
              <template #default="{ row }">
                <el-button v-if="row.audioUrls?.length" size="small" @click="openRecordings(row)">
                  Записи · {{ row.audioUrls.length }}
                </el-button>
                <span v-else>—</span>
              </template>
            </el-table-column>
            <el-table-column label="Изменён" width="100" align="center">
              <template #default="{ row }">
                <el-icon v-if="row.isEdited" class="edited-icon edited-icon--yes" role="img" aria-label="Изменён" title="Изменён"><Check /></el-icon>
                <el-icon v-else class="edited-icon edited-icon--no" role="img" aria-label="Не изменён" title="Не изменён"><Close /></el-icon>
              </template>
            </el-table-column>
            <el-table-column v-if="isAdmin" label="Действие" width="92" fixed="right" align="center">
              <template #default="{ row }">
                <el-button circle class="okk-edit-button" aria-label="Редактировать лид ОКК" title="Редактировать" @click="openOkkEditor(row)">
                  <el-icon><Edit /></el-icon>
                </el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>
      </el-tabs>
    </PagePanel>
    <el-drawer v-model="leadHoldsVisible" title="Холды лида" size="min(900px, 96vw)" destroy-on-close>
      <div v-if="selectedLead" class="lead-holds-heading">
        <strong>{{ selectedLead.phone }}</strong>
        <span>{{ selectedLead.date }} · {{ selectedLead.lidorub?.name || 'Лидоруб не указан' }}</span>
      </div>
      <el-alert v-if="leadHoldsError" :title="leadHoldsError" type="error" :closable="false" show-icon />
      <el-table
        v-else
        v-loading="leadHoldsLoading"
        :data="leadHolds"
        :empty-text="leadHoldsLoading ? 'Загрузка…' : 'У этого лида пока нет холдов'"
        row-key="_id"
        max-height="65vh"
        stripe
      >
        <el-table-column label="Офер" min-width="180">
          <template #default="{ row }">
            {{ row.offerName || '—' }}
            <el-tag v-if="row.isAfterSync" type="warning" size="small">MS</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="Дата и время" width="155">
          <template #default="{ row }">{{ formatDateTime(row.startedAt) }}</template>
        </el-table-column>
        <el-table-column prop="broker" label="Брокер" min-width="140" />
        <el-table-column label="Статус" width="135">
          <template #default="{ row }">
            <el-tag :type="holdStatusType(row.residenceStatus)" size="small">{{ holdStatusLabel(row.residenceStatus) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="Сумма офера" width="130" align="right">
          <template #default="{ row }">{{ Number(row.price || 0).toLocaleString('ru-RU') }} ₽</template>
        </el-table-column>
      </el-table>
    </el-drawer>
    <el-dialog v-model="recordingsVisible" title="Записи звонков" width="min(600px, 94vw)" destroy-on-close>
      <p v-if="recordingsLead?.phone" class="recordings-phone">{{ recordingsLead.phone }}</p>
      <CallRecordingsPlayer v-if="recordingsVisible && recordingsLead" :urls="recordingsLead.audioUrls" />
    </el-dialog>
    <el-dialog v-model="okkEditorVisible" title="Редактирование лида ОКК" width="min(520px, 94vw)">
      <el-form v-if="editingOkkLead" class="transfer-editor-form" label-position="top" :disabled="savingOkk" @submit.prevent="saveOkkLead">
        <el-form-item label="Лидоруб">
          <el-select v-model="editingOkkLead.lidorubName" filterable placeholder="Выберите лидоруба">
            <el-option v-for="user in users" :key="user._id" :label="user.name" :value="user.name" />
          </el-select>
        </el-form-item>
        <el-form-item label="ЗП за лида">
          <el-input v-model="editingOkkLead.leadSalaryPrice" inputmode="decimal" placeholder="Введите сумму">
            <template #suffix>₽</template>
          </el-input>
        </el-form-item>
        <el-form-item label="Статус ОКК">
          <el-select v-model="editingOkkLead.statusOKK">
            <el-option label="Целевой" :value="true" />
            <el-option label="Нецелевой" :value="false" />
          </el-select>
        </el-form-item>
        <el-form-item label="Комментарий ОКК">
          <el-input v-model="editingOkkLead.commentOKK" type="textarea" :rows="3" placeholder="Добавьте комментарий" />
        </el-form-item>
        <div class="okk-editor-lock">
          <el-checkbox v-model="editingOkkLead.isEdited">Зафиксировать ручное изменение</el-checkbox>
        </div>
      </el-form>
      <template #footer>
        <div class="transfer-editor-footer">
          <el-button :disabled="savingOkk" @click="okkEditorVisible = false">Отмена</el-button>
          <el-button class="transfer-save-button" :loading="savingOkk" @click="saveOkkLead">Сохранить</el-button>
        </div>
      </template>
    </el-dialog>
    <el-dialog v-model="holdEditorVisible" title="Редактирование холда" width="min(500px, 94vw)">
      <el-form v-if="editingHold" class="transfer-editor-form" label-position="top" :disabled="savingHold" @submit.prevent>
        <el-form-item label="Название офера">
          <el-input v-model="editingHold.offerName" />
        </el-form-item>
        <el-form-item label="Лидоруб">
          <el-select v-model="editingHold.lidorubName" filterable placeholder="Выберите лидоруба">
            <el-option v-for="user in users" :key="user._id" :label="user.name" :value="user.name" />
          </el-select>
        </el-form-item>
        <el-form-item label="Брокер">
          <el-select v-model="editingHold.broker" filterable allow-create placeholder="Выберите брокера">
            <el-option v-for="broker in brokers" :key="broker" :label="broker" :value="broker" />
          </el-select>
        </el-form-item>
        <el-form-item label="Сумма офера, ₽">
          <el-input
            :model-value="editingHold.price"
            inputmode="numeric"
            placeholder="Введите сумму"
            @update:model-value="updateHoldPrice"
          />
        </el-form-item>
        <el-form-item label="Статус Residence">
          <el-select v-model="editingHold.residenceStatus">
            <el-option v-for="status in residenceStatuses" :key="status" :label="holdStatusLabel(status)" :value="status" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <div class="transfer-editor-footer">
          <el-button :disabled="savingHold" @click="holdEditorVisible = false">Отмена</el-button>
          <el-button class="transfer-save-button" :loading="savingHold" @click="saveHold">Сохранить</el-button>
        </div>
      </template>
    </el-dialog>
    <el-dialog v-model="manualLeadVisible" title="Новый ручной лид" width="680px" class="manual-lead-dialog">
      <div class="manual-lead-intro">Заполните данные лида. Поля со звёздочкой обязательны.</div>
      <el-form ref="manualLeadFormRef" :model="manualLead" :rules="manualLeadRules" label-position="top" class="manual-lead-form">
        <section class="manual-lead-section">
          <div class="manual-lead-section-title">Данные лида</div>
          <div class="manual-lead-grid">
            <el-form-item label="Дата" prop="date"><el-date-picker v-model="manualLead.date" type="date" value-format="YYYY-MM-DD" format="DD.MM.YYYY" /></el-form-item>
            <el-form-item label="Время" prop="time"><el-time-picker v-model="manualLead.time" value-format="HH:mm:ss" format="HH:mm:ss" /></el-form-item>
            <el-form-item label="Телефон" prop="phone"><el-input v-model="manualLead.phone" inputmode="numeric" maxlength="15" placeholder="Только цифры" @input="manualLead.phone = manualLead.phone.replace(/\D/g, '')" /></el-form-item>
            <el-form-item label="Лидоруб" prop="lidorub"><el-select v-model="manualLead.lidorub" filterable placeholder="Выберите лидоруб"><el-option v-for="user in users" :key="user._id" :label="user.name" :value="user._id" /></el-select></el-form-item>
          </div>
          <el-form-item label="Проект / база"><el-input v-model="manualLead.leadProject" placeholder="Например, название проекта" /></el-form-item>
          <el-form-item label="Аудиозаписи"><el-input v-model="manualLead.audioUrlsText" type="textarea" :rows="2" placeholder="Вставьте ссылки, по одной на строку" /></el-form-item>
        </section>

        <section class="manual-lead-section">
          <div class="manual-lead-section-title">ОКК</div>
          <div class="manual-lead-grid manual-lead-grid--two">
            <el-form-item label="Результат ОКК"><el-select v-model="manualLead.statusOKK"><el-option label="Целевой" :value="true" /><el-option label="Нецелевой" :value="false" /></el-select></el-form-item>
            <el-form-item label="Комментарий ОКК"><el-input v-model="manualLead.commentOKK" placeholder="Комментарий, если нужен" /></el-form-item>
          </div>
        </section>

        <section class="manual-lead-section">
          <div class="manual-lead-section-title">Уникальность и оплата</div>
          <div class="manual-lead-grid">
            <el-form-item label="Уникальность"><el-select v-model="manualLead.isUnique"><el-option label="Уникальный" :value="true" /><el-option label="Повтор" :value="false" /></el-select></el-form-item>
            <el-form-item label="Последний звонок"><el-input v-model="manualLead.lastPhoneCalled" placeholder="Дата или first" /></el-form-item>
            <el-form-item label="Состояние уникальности"><el-input v-model="manualLead.uniqueState" /></el-form-item>
            <el-form-item label="ЗП за лида"><el-input-number v-model="manualLead.leadSalaryPrice" :min="0" :precision="0" controls-position="right" /></el-form-item>
          </div>
        </section>
      </el-form>
      <template #footer><div class="manual-lead-footer"><el-button @click="manualLeadVisible = false">Отмена</el-button><el-button class="create-lead-button" :loading="savingManualLead" @click="saveManualLead">Создать лид</el-button></div></template>
    </el-dialog>
  </div>
</template>

<script>
import dayjs from 'dayjs'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Check, Close, Delete, Edit } from '@element-plus/icons-vue'
import CallRecordingsPlayer from '../components/CallRecordingsPlayer.vue'

const holdStatusLabels = new Map([
  ['hold', 'Холд'],
  ['invalid', 'Нецелевой'],
  ['breaked', 'Обрыв связи'],
  ['confirmed', 'Подтверждён'],
  ['refused', 'Отказ'],
  ['created', 'В работе']
])

export default {
  components: { CallRecordingsPlayer, Check, Close, Delete, Edit },
  data() {
    const today = dayjs().format('YYYY-MM-DD')
    const user = this.$store.getters.getUserObject
    return {
      leadHoldsVisible: false,
      selectedLead: null,
      leadHolds: [],
      leadHoldsLoading: false,
      leadHoldsError: '',
      leadHoldsRequest: 0,
      recordingsVisible: false,
      recordingsLead: null,
      activeTab: 'leads', isAdmin: user?.rankName === 'admin', gte: today, lte: today, leadSearch: '', holdSearch: '', okkSearch: '', leadUserFilter: '', leadOkkFilter: null, holdUserFilter: '', holdBrokerFilter: '', holdStatusFilter: '', holdSyncFilter: null, brokers: [], residenceStatuses: ['created', 'hold', 'confirmed', 'refused', 'invalid', 'breaked'], leads: [], holds: [], okkLeads: [], users: [], loading: false, savingOkk: false, okkEditorVisible: false, editingOkkLead: null, holdEditorVisible: false, savingHold: false, editingHold: null, manualLeadVisible: false, savingManualLead: false, manualLead: { date: today, time: dayjs().format('HH:mm:ss'), phone: '', lidorub: '', leadProject: '', audioUrlsText: '', statusOKK: false, commentOKK: '', isUnique: true, lastPhoneCalled: 'first', uniqueState: 'первый лид в базе', leadSalaryPrice: 0 }, manualLeadRules: { date: [{ required: true, message: 'Укажите дату', trigger: 'change' }], time: [{ required: true, message: 'Укажите время', trigger: 'change' }], phone: [{ required: true, message: 'Укажите телефон', trigger: 'blur' }, { pattern: /^\d+$/, message: 'Телефон должен содержать только цифры', trigger: 'blur' }], lidorub: [{ required: true, message: 'Выберите лидоруба', trigger: 'change' }] }, fetchTimer: null
    }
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
    async openLeadHolds(lead) {
      const request = ++this.leadHoldsRequest
      this.selectedLead = lead
      this.leadHolds = []
      this.leadHoldsError = ''
      this.leadHoldsLoading = true
      this.leadHoldsVisible = true

      try {
        const { holds } = await this.$store.dispatch('getDataList', {
          col: `api/transfers/leads/${lead._id}/holds`
        })
        if (request === this.leadHoldsRequest) this.leadHolds = holds
      } catch {
        if (request === this.leadHoldsRequest) this.leadHoldsError = 'Не удалось загрузить холды лида'
      } finally {
        if (request === this.leadHoldsRequest) this.leadHoldsLoading = false
      }
    },
    openRecordings(row) {
      if (!this.isAdmin || !row.audioUrls?.length) return
      this.recordingsLead = row
      this.recordingsVisible = true
    },
    openOkkEditor(row) {
      this.editingOkkLead = { _id: row._id, lidorubName: row.lidorub?.name || '', leadSalaryPrice: Number(row.leadSalaryPrice) || 0, statusOKK: Boolean(row.statusOKK), commentOKK: row.commentOKK || '', isEdited: Boolean(row.isEdited) }
      this.okkEditorVisible = true
      this.$store.dispatch('getDataList', { col: 'api/users/getList' }).then(response => { this.users = response.data || [] })
    },
    openManualLeadDialog() {
      if (!this.isAdmin) return
      this.manualLead = { date: this.gte, time: dayjs().format('HH:mm:ss'), phone: '', lidorub: '', leadProject: '', audioUrlsText: '', statusOKK: false, commentOKK: '', isUnique: true, lastPhoneCalled: 'first', uniqueState: 'первый лид в базе', leadSalaryPrice: 0 }
      this.manualLeadVisible = true
    },
    async saveManualLead() {
      try { await this.$refs.manualLeadFormRef.validate() }
      catch { return }
      this.savingManualLead = true
      try {
        const payload = {
          ...this.manualLead,
          audioUrls: this.manualLead.audioUrlsText.split(/\r?\n/).map(url => url.trim()).filter(Boolean)
        }
        await this.$store.dispatch('createDataList', { col: 'api/transfers/leads/manual', data: payload })
        ElMessage.success('Ручной лид создан')
        this.manualLeadVisible = false
        await this.fetchActiveTab()
      } catch (error) { ElMessage.error(error.response?.data?.msg || error.message) }
      finally { this.savingManualLead = false }
    },
    openHoldEditor(row) {
      if (!this.isAdmin) return
      this.editingHold = { _id: row._id, offerName: row.offerName || '', lidorubName: row.lidorub?.name || row.lead?.lidorub?.name || '', broker: row.broker || '', price: Number(row.price) || 0, residenceStatus: row.residenceStatus || 'created' }
      this.holdEditorVisible = true
    },
    updateHoldPrice(value) {
      if (/^\d*$/.test(value)) this.editingHold.price = value
    },
    async confirmDeleteHold(row) {
      if (!this.isAdmin) return
      try {
        await ElMessageBox.confirm(`Удалить холд «${row.offerName}» (${row.phone})?`, 'Подтверждение удаления', {
          confirmButtonText: 'Удалить', cancelButtonText: 'Отмена', type: 'warning'
        })
        await this.$store.dispatch('deleteDataList', { col: `api/transfers/holds/${row._id}` })
        ElMessage.success('Холд удалён')
        await this.fetchActiveTab()
      } catch (error) {
        if (error !== 'cancel' && error !== 'close') ElMessage.error(error.response?.data?.msg || error.message)
      }
    },
    async saveHold() {
      if (this.savingHold || !this.editingHold) return
      const { price } = this.editingHold
      const amount = Number(price)
      if (price === '' || !Number.isFinite(amount) || amount < 0) {
        ElMessage.warning('Укажите корректную сумму офера')
        return
      }

      this.savingHold = true
      try {
        await this.$store.dispatch('updateDataList', {
          col: `api/transfers/holds/${this.editingHold._id}`,
          data: { ...this.editingHold, price: amount }
        })
        ElMessage.success('Холд обновлён')
        this.holdEditorVisible = false
        await this.fetchActiveTab()
      } catch (error) { ElMessage.error(error.response?.data?.msg || error.message) }
      finally { this.savingHold = false }
    },
    async saveOkkLead() {
      if (this.savingOkk || !this.editingOkkLead) return
      const salaryText = String(this.editingOkkLead.leadSalaryPrice).trim().replace(',', '.')
      const leadSalaryPrice = Number(salaryText)
      if (!/^\d+(?:\.\d+)?$/.test(salaryText) || !Number.isFinite(leadSalaryPrice)) {
        ElMessage.warning('Укажите зарплату за лида числом от 0')
        return
      }

      this.savingOkk = true
      try {
        await this.$store.dispatch('updateDataList', {
          col: `api/transfers/okk-leads/${this.editingOkkLead._id}`,
          data: { ...this.editingOkkLead, leadSalaryPrice }
        })
        ElMessage.success('Лид ОКК обновлён')
        this.okkEditorVisible = false
        await this.fetchActiveTab()
      } catch (error) { ElMessage.error(error.response?.data?.msg || error.message) }
      finally { this.savingOkk = false }
    },
    holdStatusLabel(status) {
      return holdStatusLabels.get(status) ?? status ?? '—'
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
.lead-date-time { display:flex; flex-direction:column; gap:2px; font-size:13px; line-height:1.25; }
.lead-date-time small { font-size:12px; color:var(--el-text-color-secondary); }
.lead-holds-heading { display:flex; flex-direction:column; gap:4px; margin-bottom:16px; }
.lead-holds-heading strong { color:var(--el-text-color-primary); font-size:18px; }
.lead-holds-heading span { color:var(--el-text-color-secondary); font-size:13px; }
.recordings-phone { margin:0 0 14px; color:var(--el-text-color-secondary); }
.okk-edit-button { width:36px; height:36px; font-size:16px; }
.edited-icon { font-size:18px; vertical-align:middle; }
.edited-icon--yes { color:var(--el-color-success); }
.edited-icon--no { color:var(--el-color-danger); }
.row-actions { display:flex; gap:6px; }
.row-actions :deep(.el-button) { width:38px; height:38px; }
.leads-tab-actions { display:flex; justify-content:flex-end; margin-bottom:12px; }
.create-lead-button, .transfer-save-button { height:40px; padding:0 18px; border-radius:9px; color:#fff !important; background:#25282d !important; border-color:#25282d !important; font-weight:700; }
.create-lead-button:hover:not(:disabled), .transfer-save-button:hover:not(:disabled) { background:#111318 !important; border-color:#111318 !important; }
.transfer-editor-form :deep(.el-form-item) { margin-bottom:16px; }
.transfer-editor-form :deep(.el-form-item__label) { font-weight:600; }
.transfer-editor-form :deep(.el-input), .transfer-editor-form :deep(.el-select) { width:100%; }
.transfer-editor-form :deep(.el-input__wrapper), .transfer-editor-form :deep(.el-select__wrapper) { min-height:40px; border-radius:8px; }
.transfer-editor-form :deep(.el-textarea__inner) { padding:10px 12px; border-radius:8px; }
.okk-editor-lock { padding:8px 12px; border:1px solid var(--el-border-color-lighter); border-radius:8px; background:var(--el-fill-color-light); }
.transfer-editor-footer { display:flex; justify-content:flex-end; align-items:center; gap:8px; }
.transfer-editor-footer :deep(.el-button) { height:40px; margin:0; border-radius:9px; }
.manual-lead-grid { display:grid; grid-template-columns:1fr 1fr; gap:12px; }
.manual-lead-grid .el-date-editor { width:100%; }
.manual-lead-intro { margin:-4px 0 18px; color:var(--el-text-color-secondary); font-size:13px; }
.manual-lead-section { padding:16px; margin-bottom:14px; border:1px solid var(--el-border-color-lighter); border-radius:12px; background:var(--el-fill-color-lighter); }
.manual-lead-section-title { margin-bottom:14px; color:var(--el-text-color-primary); font-size:14px; font-weight:700; }
.manual-lead-grid { grid-template-columns:repeat(2,minmax(0,1fr)); gap:0 14px; }
.manual-lead-grid--two { grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr); }
.manual-lead-form :deep(.el-form-item) { margin-bottom:14px; }
.manual-lead-form :deep(.el-input__wrapper), .manual-lead-form :deep(.el-select__wrapper), .manual-lead-form :deep(.el-textarea__inner), .manual-lead-form :deep(.el-input-number) { border-radius:8px; }
.manual-lead-form :deep(.el-select), .manual-lead-form :deep(.el-input-number) { width:100%; }
.manual-lead-footer { display:flex; justify-content:flex-end; gap:10px; }
.manual-lead-dialog :deep(.el-dialog__body) { padding-top:14px; }
@media (max-width:760px) { .transfers-filters :deep(.el-input), .transfers-filters :deep(.el-select) { width:100%; } }
@media (max-width:620px) { .manual-lead-grid, .manual-lead-grid--two { grid-template-columns:1fr; } }
</style>

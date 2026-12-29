<template>
  <section class="projects-panel">
    <el-form label-position="top" class="projects-filters" @submit.prevent="reload">
      <div class="projects-filter-grid">
        <el-form-item label="Фильтровать по">
          <el-select v-model="dateFilterType" class="project-field" placeholder="По дате лида" @change="reload">
            <el-option label="По дате лида" value="date" />
            <el-option label="По дате выгрузки" value="exportDate" />
          </el-select>
        </el-form-item>
        <el-form-item :label="dateFilterType === 'exportDate' ? 'Период выгрузки' : 'Период лидов'">
          <el-date-picker
            v-model="range"
            class="project-field"
            type="daterange"
            value-format="YYYY-MM-DD"
            format="DD.MM.YYYY"
            start-placeholder="С даты"
            end-placeholder="По дату"
            :clearable="false"
          />
        </el-form-item>
        <el-form-item label="Результаты звонков">
          <el-select
            v-model="selectedStatuses"
            class="project-field"
            multiple
            collapse-tags
            collapse-tags-tooltip
            :max-collapse-tags="1"
            clearable
            filterable
            placeholder="Все результаты"
          >
            <el-option
              v-for="status in statusOptions"
              :key="status"
              :label="statusLabel(status)"
              :value="status"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="Проекты">
          <el-select
            v-model="selectedProjectNames"
            class="project-field"
            multiple
            collapse-tags
            collapse-tags-tooltip
            :max-collapse-tags="1"
            clearable
            filterable
            placeholder="Все проекты"
          >
            <el-option
              v-for="projectName in projectNameOptions"
              :key="projectName"
              :label="projectName"
              :value="projectName"
            />
          </el-select>
        </el-form-item>
      </div>
      <div class="projects-filter-actions">
        <el-button class="project-button project-button--main" :loading="loading" native-type="submit">Показать</el-button>
        <div class="projects-file-actions">
          <el-button class="project-button" :icon="Upload" @click="exportDialog = true">Загрузить TXT-выгрузку</el-button>
          <el-button class="project-button" :icon="Download" :loading="exporting" @click="exportToExcel">Выгрузить в Excel</el-button>
        </div>
      </div>
    </el-form>

    <el-alert v-if="error" class="projects-message" :title="error" type="error" :closable="false" show-icon />
    <el-alert v-if="exportMessage" class="projects-message" :title="exportMessage" :type="exportMessageType" :closable="false" show-icon />

    <el-table
      class="project-table"
      v-loading="loading"
      :data="tableRows"
    >
      <template #empty>
        <div class="projects-empty">
          <el-icon aria-hidden="true"><Document /></el-icon>
          <span>За выбранный период лидов нет</span>
        </div>
      </template>
      <el-table-column label="Дата" width="130" class-name="project-numeric">
        <template #default="{ row }">
          <div class="project-cell-lines">
            <span v-if="row.date">{{ row.date }}</span>
            <span v-else class="project-placeholder">—</span>
            <small v-if="row.exportDate" class="project-cell-secondary" title="Дата выгрузки">{{ row.exportDate }}</small>
          </div>
        </template>
      </el-table-column>
      <el-table-column label="Контакт" min-width="190">
        <template #default="{ row }">
          <div class="project-cell-lines">
            <strong v-if="row.phone" class="project-phone">{{ row.phone }}</strong>
            <span v-else class="project-placeholder">—</span>
            <small v-if="row.contactDetails" class="project-cell-secondary project-cell-ellipsis" :title="row.contactDetails">
              {{ row.contactDetails }}
            </small>
          </div>
        </template>
      </el-table-column>
      <el-table-column prop="region" label="Регион" min-width="180" show-overflow-tooltip>
        <template #default="{ row }">
          <span v-if="row.region">{{ row.region }}</span>
          <span v-else class="project-placeholder">—</span>
        </template>
      </el-table-column>
      <el-table-column label="Аудио" width="100" align="center">
        <template #default="{ row }">
          <el-button
            v-if="row.audioArray?.length"
            class="project-button project-audio-button"
            :icon="Headset"
            :aria-label="'Открыть аудиозаписи (' + row.audioArray.length + ')'"
            @click="openAudio(row.audioArray)"
          >
            {{ row.audioArray.length }}
          </el-button>
          <span v-else class="project-placeholder">—</span>
        </template>
      </el-table-column>
      <el-table-column label="Проект" min-width="120">
        <template #default="{ row }">
          <el-space v-if="row.projectName?.length" wrap>
            <el-tag v-for="projectName in row.projectName" :key="projectName" type="info" size="small">
              {{ projectName }}
            </el-tag>
          </el-space>
          <span v-else class="project-placeholder">—</span>
        </template>
      </el-table-column>
      <el-table-column label="Лидоруб" min-width="120">
        <template #default="{ row }">
          <el-space v-if="row.leadorub?.length" wrap>
            <el-tag v-for="leadorub in row.leadorub" :key="leadorub" type="info" size="small">
              {{ leadorub }}
            </el-tag>
          </el-space>
          <span v-else class="project-placeholder">—</span>
        </template>
      </el-table-column>
      <el-table-column label="Статусы лида" :min-width="statusColumnWidth">
        <template #default="{ row }">
          <div v-if="row.leadStatuses?.length" class="project-status-list">
            <el-tag
              v-for="(status, index) in row.leadStatuses.slice(0, 2)"
              :key="`${status}-${index}`"
              :type="getTagTypeByStatus(status)"
              class="project-status-tag"
              size="small"
            >
              {{ statusLabel(status) }}
            </el-tag>
            <el-tooltip v-if="row.leadStatuses.length > 2" placement="top" :trigger="['hover', 'focus']">
              <template #content>
                <ul class="project-status-tooltip">
                  <li v-for="(status, index) in row.leadStatuses" :key="`${status}-${index}`">{{ statusLabel(status) }}</li>
                </ul>
              </template>
              <el-tag class="project-status-tag" type="info" size="small" tabindex="0" aria-label="Все статусы лида">
                +{{ row.leadStatuses.length - 2 }}
              </el-tag>
            </el-tooltip>
          </div>
          <span v-else class="project-placeholder">—</span>
        </template>
      </el-table-column>
    </el-table>

    <el-dialog v-model="audioDialog" title="Прослушивание записи" width="min(560px, 94vw)" destroy-on-close>
      <el-select v-if="audioUrls.length > 1" v-model="currentAudioUrl" class="project-field project-audio-select" aria-label="Выберите запись">
        <el-option v-for="(url, index) in audioUrls" :key="index" :label="'Запись ' + (index + 1)" :value="url" />
      </el-select>
      <audio v-if="audioDialog && currentAudioUrl" :src="currentAudioUrl" controls autoplay class="project-audio-player" />
    </el-dialog>

    <el-dialog v-model="exportDialog" title="Дата выгрузки из TXT" width="min(520px, 94vw)" destroy-on-close>
      <el-form label-position="top">
        <el-form-item label="Дата выгрузки">
          <el-date-picker
            v-model="selectedExportDate"
            class="project-field"
            type="date"
            value-format="YYYY-MM-DD"
            format="DD.MM.YYYY"
            :clearable="false"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="TXT-файл со списком номеров">
          <el-upload
            :auto-upload="false"
            :limit="1"
            accept=".txt,text/plain"
            :on-change="onExportFileChange"
            :on-remove="clearExportFile"
          >
            <el-button class="project-button" :icon="Upload">Выбрать TXT-файл</el-button>
            <template #tip>
              <div class="el-upload__tip">Один номер телефона в строке</div>
            </template>
          </el-upload>
        </el-form-item>
      </el-form>
      <template #footer>
        <div class="projects-dialog-actions">
          <el-button class="project-button" @click="exportDialog = false">Отмена</el-button>
          <el-button class="project-button project-button--main" :loading="exportingDate" @click="submitExportDate">Сохранить дату</el-button>
        </div>
      </template>
    </el-dialog>


    <el-pagination
      class="projects-pagination"
      v-model:current-page="page"
      v-model:page-size="pageSize"
      :page-sizes="[5, 10, 25, 50, 100, 500]"
      :total="total"
      layout="total, sizes, prev, pager, next, jumper"
      @current-change="load"
      @size-change="changePageSize"
    />
  </section>
</template>

<script>
import { leadStatusLabel as statusLabel } from '@/utils/leadStatuses'
import dayjs from 'dayjs'
import { Document, Download, Headset, Upload } from '@element-plus/icons-vue'

const defaultStatusOptions = [
  'Автоответчик',
  'Не интересно',
  'Потерян (системный)',
  'Нет ответа (системный)',
  'Недозвон',
  'Неопознанная ошибка (системный)',
  'Перезвонить',
  'Обнаружен автоответчик (системный)',
  'Целевой Лид',
  'Отклонен (системный)'
]

const emptyValues = new Set(['—', '---', 'фио не указано', 'не указан', 'нет аудио', 'нет статусов'])

function displayValue(value) {
  const text = String(value ?? '').trim()
  return emptyValues.has(text.toLowerCase()) ? '' : text
}

function displayDate(value) {
  if (!displayValue(value)) return ''
  const date = dayjs(value)
  return date.isValid() ? date.format('DD.MM.YYYY') : ''
}

export default {
  name: 'CallsProjectsView',
  components: { Document },
  setup: () => ({ Download, Headset, Upload }),
  data() {
    return {
      range: [
        dayjs().startOf('month').format('YYYY-MM-DD'),
        dayjs().format('YYYY-MM-DD')
      ],
      rows: [],
      total: 0,
      page: 1,
      pageSize: 25,
      selectedStatuses: [],
      statusOptions: defaultStatusOptions,
      selectedProjectNames: [],
      projectNameOptions: [],
      dateFilterType: 'date',
      loading: false,
      exporting: false,
      error: '',
      exportDialog: false,
      selectedExportDate: dayjs().format('YYYY-MM-DD'),
      exportFile: null,
      exportingDate: false,
      exportMessage: '',
      exportMessageType: 'success',
      audioDialog: false,
      audioUrls: [],
      currentAudioUrl: '',
      requestId: 0
    }
  },
  computed: {
    tableRows() {
      return this.rows.map(row => ({
        ...row,
        date: displayDate(row.date),
        exportDate: displayDate(row.exportDate),
        phone: displayValue(row.phone),
        region: displayValue(row.region),
        contactDetails: [displayValue(row.clientName), displayValue(row.clientAge || '')].filter(Boolean).join(', '),
        projectName: (row.projectName || []).map(displayValue).filter(Boolean),
        leadorub: (row.leadorub || []).map(displayValue).filter(Boolean),
        leadStatuses: (row.leadStatuses || []).map(displayValue).filter(Boolean),
        audioArray: (row.audioArray || []).map(displayValue).filter(Boolean)
      }))
    },
    statusColumnWidth() {
      const tags = this.tableRows.flatMap(row => row.leadStatuses.slice(0, 2))
      if (!tags.length) return 190

      const ctx = document.createElement('canvas').getContext('2d')
      if (!ctx) return 190
      ctx.font = `12px ${getComputedStyle(this.$el).fontFamily}`
      return tags.reduce((width, status) => {
        return Math.max(width, Math.ceil(ctx.measureText(statusLabel(status)).width) + 40)
      }, 190)
    }
  },
  methods: {
    statusLabel,
    async load() {
      if (!this.range || this.range.length !== 2) return

      const requestId = ++this.requestId
      this.loading = true
      this.error = ''

      try {
        const result = await this.$store.dispatch('getDataList', {
          col: 'api/calls-projects',
          params: {
            gte: this.range[0],
            lte: this.range[1],
            dateField: this.dateFilterType,
            page: this.page,
            limit: this.pageSize,
            statuses: this.selectedStatuses.join(','),
            projectNames: this.selectedProjectNames.join(',')
          }
        })

        if (requestId !== this.requestId) return
        this.rows = result.data || []
        this.total = result.total || 0
      } catch (error) {
        if (requestId !== this.requestId) return
        this.rows = []
        this.total = 0
        this.error = error.response?.data?.msg || error.message || 'Не удалось загрузить лидов'
      } finally {
        if (requestId === this.requestId) this.loading = false
      }
    },
    reload() {
      this.page = 1
      this.loadStatusOptions()
      this.load()
    },
    changePageSize() {
      this.page = 1
      this.load()
    },
    statusType(status) {
      const normalized = String(status || '').toLowerCase()
      if (['hold', 'confirmed'].some(value => normalized.includes(value))) return 'success'
      if (['refused', 'invalid', 'breaked', 'rejected'].some(value => normalized.includes(value))) return 'danger'
      if (['created', 'new', 'нов'].some(value => normalized.includes(value))) return 'info'
      return 'warning'
    },
    getTagTypeByStatus(text) {
      switch (text) {
        case 'Автоответчик': return 'warning'
        case 'Не интересно': return 'danger'
        case 'Потерян (системный)': return 'danger'
        case 'Нет ответа (системный)': return 'warning'
        case 'Недозвон': return 'warning'
        case 'Неопознанная ошибка (системный)': return 'danger'
        case 'Перезвонить': return 'success'
        case 'Обнаружен автоответчик (системный)': return 'danger'
        case 'Целевой Лид': return 'success'
        case 'Отклонен (системный)': return 'danger'
      }
    },
    openAudio(urls) {
      this.audioUrls = urls
      this.currentAudioUrl = urls[0]
      this.audioDialog = true
    },
    async loadStatusOptions() {
      if (!this.range || this.range.length !== 2) return
      try {
        const [statusesResult, projectsResult] = await Promise.all([
          this.$store.dispatch('getDataList', {
            col: 'api/calls-projects/statuses',
            params: { gte: this.range[0], lte: this.range[1], dateField: this.dateFilterType }
          }),
          this.$store.dispatch('getDataList', {
            col: 'api/calls-projects/project-names',
            params: { gte: this.range[0], lte: this.range[1], dateField: this.dateFilterType }
          })
        ])
        const values = statusesResult.data || []
        this.statusOptions = [...new Set([...defaultStatusOptions, ...values])]
        this.projectNameOptions = projectsResult.data || []
      } catch (error) {
        this.statusOptions = defaultStatusOptions
        this.projectNameOptions = []
      }
    },
    escapeCell(value) {
      return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
    },
    onExportFileChange(uploadFile) {
      this.exportFile = uploadFile?.raw || null
    },
    clearExportFile() {
      this.exportFile = null
    },
    async submitExportDate() {
      if (!this.selectedExportDate || !this.exportFile) {
        this.exportMessageType = 'warning'
        this.exportMessage = 'Выберите дату и TXT-файл'
        return
      }
      this.exportingDate = true
      this.exportMessage = ''
      try {
        const formData = new FormData()
        formData.append('file', this.exportFile)
        formData.append('exportDate', this.selectedExportDate)
        const result = await this.$store.dispatch('uploadDataList', {
          col: 'api/calls-projects/export-date',
          data: formData
        })
        const data = result.data || {}
        this.exportMessageType = 'success'
        this.exportMessage = `Номеров в файле: ${data.filePhones || 0}. Совпало лидов: ${data.matched || 0}. Обновлено: ${data.updated || 0}.`
        this.exportFile = null
        this.exportDialog = false
        await this.load()
      } catch (error) {
        this.exportMessageType = 'error'
        this.exportMessage = error.response?.data?.msg || error.message || 'Не удалось обработать TXT-файл'
      } finally {
        this.exportingDate = false
      }
    },
    async exportToExcel() {
      if (!this.range || this.range.length !== 2 || this.exporting) return

      this.exporting = true
      this.error = ''

      try {
        const allRows = []
        let exportPage = 1
        const exportLimit = 500

        while (true) {
          const result = await this.$store.dispatch('getDataList', {
            col: 'api/calls-projects',
            params: {
              gte: this.range[0],
              lte: this.range[1],
              dateField: this.dateFilterType,
              page: exportPage,
              limit: exportLimit,
              statuses: this.selectedStatuses.join(','),
              projectNames: this.selectedProjectNames.join(',')
            }
          })

          const rows = result.data || []
          allRows.push(...rows)
          if (rows.length < exportLimit || allRows.length >= result.total) break
          exportPage += 1
        }

        const headers = ['Дата', 'Телефон', 'Регион', 'Клиент', 'Возраст', 'Дата выгрузки', 'Аудио', 'Проект', 'Лидоруб', 'Статусы лида']
        const body = allRows.map(row => [
          row.date,
          row.phone,
          row.region,
          row.clientName,
          row.clientAge,
          row.exportDate,
          (row.audioArray || []).join(', '),
          (row.projectName || []).join(', '),
          (row.leadorub || []).join(', '),
          (row.leadStatuses || []).map(statusLabel).join(', ')
        ])
        const table = [headers, ...body].map(cells => `
          <tr>${cells.map(cell => `<td>${this.escapeCell(cell)}</td>`).join('')}</tr>
        `).join('')
        const workbook = `<!doctype html><html><head><meta charset="utf-8"></head><body><table>${table}</table></body></html>`
        const blob = new Blob([workbook], { type: 'application/vnd.ms-excel;charset=utf-8' })
        const url = URL.createObjectURL(blob)
        const link = document.createElement('a')
        link.href = url
        link.download = `лиды-проектов_${this.range[0]}_${this.range[1]}.xls`
        document.body.appendChild(link)
        link.click()
        link.remove()
        URL.revokeObjectURL(url)
      } catch (error) {
        this.error = error.response?.data?.msg || error.message || 'Не удалось выгрузить файл'
      } finally {
        this.exporting = false
      }
    }
  },
  mounted() {
    this.loadStatusOptions()
    this.load()
  }
}
</script>

<style scoped>
.projects-filters { margin-bottom: 16px; }
.projects-filter-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}
.projects-filter-grid :deep(.el-form-item) { min-width: 0; margin-bottom: 0; }
.projects-filter-grid :deep(.el-form-item__label) {
  margin-bottom: 4px;
  color: var(--el-text-color-secondary);
  font-size: 12px;
  font-weight: 500;
}
.projects-filter-grid :deep(.project-field) { width: 100%; }

.projects-filter-actions, .projects-file-actions, .projects-dialog-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.projects-filter-actions { justify-content: space-between; margin-top: 12px; }
.projects-dialog-actions { justify-content: flex-end; }
.projects-message { margin-bottom: 12px; }
.projects-file-actions :deep(.project-button),
.project-table :deep(.project-audio-button) { gap: 6px; }
.projects-file-actions :deep(.el-icon + span),
.project-table :deep(.project-audio-button .el-icon + span) { margin-left: 0; }
.project-audio-button { padding-inline: 9px; }
.project-audio-select { width: 100%; margin-bottom: 12px; }
.project-audio-player { display: block; width: 100%; }
.project-cell-lines { display: flex; flex-direction: column; gap: 2px; min-width: 0; line-height: 1.3; }
.project-phone { font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }
.project-cell-secondary { color: var(--el-text-color-secondary); font-size: 12px; }
.project-cell-ellipsis { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.project-status-list { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; }
.project-status-tag { flex: 0 0 auto; white-space: nowrap; font-size: 12px; font-weight: 400; }
.project-status-tooltip { max-width: min(320px, 80vw); margin: 0; padding-left: 16px; }
.projects-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 28px 8px;
  color: var(--el-text-color-secondary);
  line-height: 1.4;
}
.projects-empty .el-icon { font-size: 24px; }

.projects-pagination {
  flex-wrap: wrap;
  gap: 6px;
  --el-pagination-button-height: 38px;
  --el-pagination-hover-color: var(--el-text-color-primary);
}
.projects-pagination :deep(.el-pagination__sizes .el-select) { width: 115px; }
.projects-pagination :deep(.el-pagination__sizes .el-select__wrapper) {
  min-height: 38px;
  padding-inline: 7px;
  gap: 4px;
  border-radius: 8px;
  font-size: 12px;
}
.projects-pagination :deep(.el-pagination__jump .el-input__wrapper),
.projects-pagination :deep(:is(.btn-prev, .btn-next, .el-pager li)) { border-radius: 8px; }

@media (width < 992px) {
  .projects-filter-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>

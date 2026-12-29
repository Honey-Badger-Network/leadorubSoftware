<template>
  <section class="projects-panel" v-loading="loading">
    <el-form class="project-add-form" @submit.prevent="save">
      <el-select v-model="selectedProjectId" class="project-field project-add-select" filterable clearable aria-label="Выберите проект" placeholder="Выберите проект">
        <el-option v-for="project in availableProjects" :key="project.id" :label="project.label" :value="project.id">
          <span>{{ project.label }}</span>
          <span class="project-option-id">ID: {{ project.id }}</span>
        </el-option>
      </el-select>
      <el-button class="project-button project-button--main" :loading="saving" native-type="submit">Добавить проект</el-button>
    </el-form>
    <el-alert v-if="message" class="project-settings-message" :title="message" :type="messageType" :closable="false" show-icon />
    <el-table class="project-table" :data="savedProjects" empty-text="Сохранённых проектов нет">
      <el-table-column prop="name" label="Название проекта" min-width="220" class-name="project-name">
        <template #default="{ row }">
          <span v-if="row.name">{{ row.name }}</span>
          <span v-else class="project-placeholder">—</span>
        </template>
      </el-table-column>
      <el-table-column prop="projectId" label="ID проекта" min-width="145" class-name="project-id">
        <template #default="{ row }">
          <span v-if="row.projectId">{{ row.projectId }}</span>
          <span v-else class="project-placeholder">—</span>
        </template>
      </el-table-column>
      <el-table-column label="Состояние" min-width="125">
        <template #default="{ row }">
          <el-tag v-if="row.state === 'active'" type="success" effect="light">Активен</el-tag>
          <span v-else-if="row.state">{{ row.state }}</span>
          <span v-else class="project-placeholder">—</span>
        </template>
      </el-table-column>
      <el-table-column label="Действия" width="98" align="right" fixed="right">
        <template #default="{ row }">
          <el-button class="project-button project-delete-button" :aria-label="'Удалить проект ' + row.name" title="Удалить проект" @click="remove(row)">
            <el-icon><Delete /></el-icon>
          </el-button>
        </template>
      </el-table-column>
    </el-table>
  </section>
</template>

<script>
import { Delete } from '@element-plus/icons-vue'

export default {
  name: 'CallsProjectsSettingsView',
  components: { Delete },
  data() {
    return { availableProjects: [], savedProjects: [], selectedProjectId: '', loading: false, saving: false, message: '', messageType: 'success' }
  },
  methods: {
    normalizeProject(project) {
      const id = project.id ?? project.project_id ?? project.projectId
      if (id === undefined || id === null) return null
      return { id: String(id), label: project.name || project.title || project.project_name || `Проект ${id}`, name: project.name || project.title || project.project_name || `Проект ${id}`, state: project.state || project.status || '' }
    },
    async load() {
      this.loading = true
      this.message = ''
      try {
        const [projectsResponse, savedResponse] = await Promise.all([
          this.$store.dispatch('getDataList', { col: 'api/skorozvon/projects', params: {} }),
          this.$store.dispatch('getDataList', { col: 'api/calls-projects/config', params: {} })
        ])
        this.availableProjects = (projectsResponse.data || []).map(this.normalizeProject).filter(Boolean)
        this.savedProjects = savedResponse.data || []
      } catch (error) {
        this.messageType = 'error'; this.message = error.response?.data?.msg || error.message || 'Не удалось загрузить проекты'
      } finally { this.loading = false }
    },
    async save() {
      const project = this.availableProjects.find(item => item.id === this.selectedProjectId)
      if (!project) { this.messageType = 'warning'; this.message = 'Сначала выберите проект'; return }
      this.saving = true; this.message = ''
      try {
        const response = await this.$store.dispatch('updateDataList', { col: 'api/calls-projects/config', data: { projectId: project.id, name: project.name, state: project.state } })
        const saved = response.data
        const index = this.savedProjects.findIndex(item => item.projectId === saved.projectId)
        if (index === -1) this.savedProjects.push(saved); else this.savedProjects.splice(index, 1, saved)
        this.messageType = 'success'; this.message = 'Проект сохранён'
      } catch (error) {
        this.messageType = 'error'; this.message = error.response?.data?.msg || error.message || 'Не удалось сохранить проект'
      } finally { this.saving = false }
    },
    async remove(project) {
      try {
        await this.$store.dispatch('deleteDataList', { col: 'api/calls-projects/config', data: { projectId: project.projectId } })
        this.savedProjects = this.savedProjects.filter(item => item.projectId !== project.projectId)
        this.messageType = 'success'; this.message = 'Проект удалён из базы'
      } catch (error) {
        this.messageType = 'error'; this.message = error.response?.data?.msg || error.message || 'Не удалось удалить проект'
      }
    }
  },
  mounted() { this.load() }
}
</script>

<style scoped>
.project-add-form { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin-bottom: 16px; }
.project-add-select { width: 320px; max-width: 100%; }
.project-option-id { margin-left: 8px; color: var(--el-text-color-secondary); }
.project-settings-message { margin-bottom: 12px; }
.project-table :deep(.project-name) { font-weight: 600; }
.project-table :deep(.project-id) { font-family: monospace; color: var(--el-text-color-secondary); }
</style>

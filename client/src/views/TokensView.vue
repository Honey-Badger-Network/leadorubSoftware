<template>
  <div class="tokens-page">
    <PageHeader
      eyebrow="Интеграции"
      title="Токены доступа"
      description="Состояние сервисных токенов и ручное обновление подключения SpeedCalls."
    />

    <el-card shadow="never" v-loading="loading">
      <div class="tokens-toolbar">
        <el-button :loading="loading" @click="loadTokens">Обновить список</el-button>
      </div>

      <el-alert v-if="message" :title="message" :type="messageType" :closable="false" show-icon class="tokens-message" />

      <el-table :data="tokens" border stripe empty-text="Токены ещё не сохранены">
        <el-table-column prop="integrationName" label="Интеграция" min-width="180" />
        <el-table-column label="Токен" min-width="180">
          <template #default="{ row }"><code>{{ row.tokenPreview }}</code></template>
        </el-table-column>
        <el-table-column prop="scope" label="Права" min-width="220" />
        <el-table-column label="Состояние" min-width="170">
          <template #default="{ row }">
            <el-tag :type="tokenState(row).type">{{ tokenState(row).label }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="Истекает" min-width="190">
          <template #default="{ row }">{{ formatDate(row.expiresAt) }}</template>
        </el-table-column>
        <el-table-column label="Действия" width="190" fixed="right">
          <template #default="{ row }">
            <el-button
              v-if="row.integrationName === 'speedCalls'"
              type="primary"
              :loading="refreshing"
              @click="refreshToken"
            >
              Обновить токен
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>
  </div>
</template>

<script>
import dayjs from 'dayjs'
import { ElMessage } from 'element-plus'
import PageHeader from '../components/PageHeader.vue'

export default {
  name: 'TokensView',
  components: { PageHeader },
  data() {
    return { tokens: [], loading: false, refreshing: false, message: '', messageType: 'success' }
  },
  methods: {
    async loadTokens() {
      this.loading = true
      try {
        const response = await this.$store.dispatch('getDataList', { col: 'api/tokens' })
        this.tokens = response.data || []
      } catch (error) {
        this.messageType = 'error'
        this.message = error.response?.data?.msg || error.message || 'Не удалось загрузить токены'
      } finally { this.loading = false }
    },
    async refreshToken() {
      this.refreshing = true
      this.message = ''
      try {
        const response = await this.$store.dispatch('createDataList', { col: 'api/tokens/speedcalls/refresh', data: {} })
        const index = this.tokens.findIndex((item) => item.integrationName === 'speedCalls')
        if (index === -1) this.tokens.push(response.data)
        else this.tokens.splice(index, 1, response.data)
        this.messageType = 'success'
        this.message = response.msg || 'Токен обновлён'
        ElMessage.success(this.message)
      } catch (error) {
        this.messageType = 'error'
        this.message = error.response?.data?.msg || error.message || 'Не удалось обновить токен'
      } finally { this.refreshing = false }
    },
    formatDate(value) {
      return value ? dayjs(value).format('DD.MM.YYYY HH:mm') : '—'
    },
    tokenState(row) {
      if (!row.expiresAt) return { label: 'Срок не указан', type: 'warning' }
      return new Date(row.expiresAt).getTime() > Date.now()
        ? { label: 'Действует', type: 'success' }
        : { label: 'Истёк', type: 'danger' }
    }
  },
  mounted() { this.loadTokens() }
}
</script>

<style scoped>
.tokens-page { max-width: 1680px; margin: 0 auto; padding-bottom: 40px; }
.tokens-toolbar { display: flex; justify-content: flex-end; margin-bottom: 16px; }
.tokens-message { margin-bottom: 16px; }
code { color: var(--el-text-color-regular); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
</style>

<template>
  <div class="tokens-page">
    <PageHeader eyebrow="Интеграции" title="Токены доступа" description="Состояние сервисных токенов и ручное обновление подключения SpeedCalls.">
      <template #actions>
        <el-button class="list-refresh-button" :loading="loading" @click="loadTokens"><el-icon><Refresh /></el-icon>Обновить список</el-button>
      </template>
    </PageHeader>

    <el-card class="tokens-card" shadow="never" v-loading="loading">
      <el-alert v-if="message" :title="message" :type="messageType" :closable="false" show-icon class="tokens-message" />
      <el-table :data="tokens" class="tokens-table" border empty-text="Токены ещё не сохранены">
        <el-table-column label="Интеграция" min-width="180">
          <template #default="{ row }"><div class="integration-cell"><el-icon><Key /></el-icon><strong>{{ row.integrationName === 'speedCalls' ? 'SpeedCalls' : row.integrationName }}</strong></div></template>
        </el-table-column>
        <el-table-column label="Токен" min-width="230">
          <template #default="{ row }"><div class="token-cell"><el-popover trigger="click" :width="340"><template #reference><code class="token-badge">{{ tokenDisplay(row) }}</code></template><code class="full-token">{{ tokenValue(row) || 'Токен недоступен' }}</code></el-popover><el-button text class="icon-action" aria-label="Скопировать токен" title="Скопировать токен" @click="copyToken(row)"><el-icon><CopyDocument /></el-icon></el-button></div></template>
        </el-table-column>
        <el-table-column label="Права" min-width="260">
          <template #default="{ row }"><div class="scope-list"><el-tag v-for="scope in scopes(row.scope)" :key="scope" effect="plain" size="small">{{ scope }}</el-tag><span v-if="!scopes(row.scope).length" class="muted">—</span></div></template>
        </el-table-column>
        <el-table-column label="Состояние" min-width="140"><template #default="{ row }"><el-tag :type="tokenState(row).type" effect="light">{{ tokenState(row).label }}</el-tag></template></el-table-column>
        <el-table-column label="Истекает" min-width="190"><template #default="{ row }"><div class="expiry-cell"><span>{{ formatDate(row.expiresAt) }}</span><small :class="expiryClass(row.expiresAt)">{{ timeLeft(row.expiresAt) }}</small></div></template></el-table-column>
        <el-table-column label="Действия" width="180" align="right" header-align="right" fixed="right"><template #default="{ row }"><el-button v-if="row.integrationName === 'speedCalls'" class="brand-button" :loading="refreshing" @click="refreshToken"><el-icon><Refresh /></el-icon>Обновить токен</el-button></template></el-table-column>
      </el-table>
    </el-card>
  </div>
</template>

<script>
import dayjs from 'dayjs'
import { ElMessage } from 'element-plus'
import { Refresh, Key, CopyDocument } from '@element-plus/icons-vue'
import PageHeader from '../components/PageHeader.vue'

export default {
  name: 'TokensView', components: { PageHeader, Refresh, Key, CopyDocument },
  data() { return { tokens: [], loading: false, refreshing: false, message: '', messageType: 'success' } },
  methods: {
    async loadTokens() { this.loading = true; try { const response = await this.$store.dispatch('getDataList', { col: 'api/tokens' }); this.tokens = response.data || [] } catch (error) { this.messageType = 'error'; this.message = error.response?.data?.msg || error.message || 'Не удалось загрузить токены' } finally { this.loading = false } },
    async refreshToken() { this.refreshing = true; this.message = ''; try { const response = await this.$store.dispatch('createDataList', { col: 'api/tokens/speedcalls/refresh', data: {} }); const index = this.tokens.findIndex((item) => item.integrationName === 'speedCalls'); if (index === -1) this.tokens.push(response.data); else this.tokens.splice(index, 1, response.data); this.messageType = 'success'; this.message = response.msg || 'Токен обновлён'; ElMessage.success(this.message) } catch (error) { this.messageType = 'error'; this.message = error.response?.data?.msg || error.message || 'Не удалось обновить токен' } finally { this.refreshing = false } },
    tokenValue(row) { const value = row.token || row.accessToken || row.tokenPreview; return typeof value === 'string' ? value : '' },
    tokenDisplay(row) { const value = this.tokenValue(row); if (!value) return '••••••••'; if (value.length < 10) return `••••••••${value.slice(-4)}`; return `${value.slice(0, 6)}••••••${value.slice(-4)}` },
    async copyToken(row) { const value = this.tokenValue(row); if (!value) return ElMessage.warning('Токен недоступен для копирования'); try { await navigator.clipboard.writeText(value); ElMessage.success('Токен скопирован') } catch (_) { ElMessage.error('Не удалось скопировать токен') } },
    scopes(value) { return typeof value === 'string' ? value.trim().split(/\s+/).filter(Boolean) : [] },
    formatDate(value) { return value ? dayjs(value).format('DD.MM.YYYY HH:mm') : '—' },
    timeLeft(value) { if (!value) return 'Срок не указан'; const ms = dayjs(value).diff(dayjs()); if (ms <= 0) return 'Срок истёк'; const days = Math.floor(ms / 86400000); const hours = Math.floor((ms % 86400000) / 3600000); const minutes = Math.floor((ms % 3600000) / 60000); return days ? `Осталось ${days} дн. ${hours} ч.` : hours ? `Осталось ${hours} ч. ${minutes} мин.` : `Осталось ${minutes} мин.` },
    expiryClass(value) { if (!value) return ''; const ms = dayjs(value).diff(dayjs()); return ms <= 0 ? 'expiry-danger' : ms < 30 * 60 * 1000 ? 'expiry-warning' : '' },
    tokenState(row) { if (!row.expiresAt) return { label: 'Срок не указан', type: 'warning' }; return new Date(row.expiresAt).getTime() > Date.now() ? { label: 'Действует', type: 'success' } : { label: 'Истёк', type: 'danger' } }
  }, mounted() { this.loadTokens() }
}
</script>

<style scoped>
.tokens-page { max-width: 1680px; margin: 0 auto; padding-bottom: 40px; }
.tokens-card { border-radius: 14px; }
.tokens-card :deep(.el-card__body) { padding: 16px 24px; }
.tokens-message { margin-bottom: 16px; }
.list-refresh-button, .brand-button { height: 38px; padding: 0 14px; border-radius: 8px; }
.list-refresh-button { gap: 6px; }
.brand-button { height: 34px; padding: 0 14px; gap: 6px; font-size: 13px; border-color: #1e2229; background: #1e2229; color: #fff; }
.brand-button:hover { border-color: #343a44; background: #343a44; color: #fff; }
.integration-cell { display: flex; align-items: center; gap: 9px; }
.token-cell { display: inline-flex; align-items: center; gap: 6px; max-width: 100%; }
.integration-cell .el-icon { color: var(--el-text-color-secondary); }
.token-cell .token-badge { flex: 0 0 auto; color: var(--el-text-color-regular); font-family: monospace; font-size: 13px; padding: 4px 10px; border-radius: 6px; background: var(--el-fill-color-light); border: 1px solid var(--el-border-color-lighter); white-space: nowrap; user-select: all; cursor: pointer; }
.full-token { display: block; color: var(--el-text-color-regular); word-break: break-all; font-family: monospace; font-size: 12px; }
.token-cell .icon-action { flex: 0 0 28px; width: 28px; height: 28px; padding: 0; margin-left: 0; color: var(--el-text-color-secondary); }
.token-cell .icon-action:hover { color: var(--el-text-color-primary); background: var(--el-fill-color); }
.scope-list { display: flex; flex-wrap: wrap; gap: 6px; max-width: 280px; }
.scope-list :deep(.el-tag) { background: var(--el-fill-color); border-color: var(--el-border-color-lighter); color: var(--el-text-color-regular); }
.tokens-table { --el-table-border-color: var(--el-border-color); --el-table-border: 1px solid var(--el-border-color); }
.expiry-cell { display: flex; flex-direction: column; gap: 3px; font-variant-numeric: tabular-nums; }
.expiry-cell small, .muted { color: var(--el-text-color-secondary); }
.expiry-cell .expiry-warning { color: var(--el-color-warning); font-weight: 500; }
.expiry-cell .expiry-danger { color: var(--el-color-danger); }
html.dark .brand-button { border-color: #e5e7eb; background: #e5e7eb; color: #1e2229; }
html.dark .brand-button:hover { border-color: #fff; background: #fff; }
@media (max-width: 720px) { .tokens-card :deep(.el-card__body) { padding: 14px; } }
</style>

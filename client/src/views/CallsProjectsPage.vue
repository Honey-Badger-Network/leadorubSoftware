<template>
  <div class="projects-page">
    <header class="projects-page-heading">
      <h1>Лиды проектов</h1>
      <p>Управление лидами Скорозвона, импорт выгрузок и настройка синхронизации</p>
    </header>
    <el-tabs v-model="activeTab" class="projects-page-tabs">
      <el-tab-pane name="leads" label="Лиды проектов" lazy>
        <CallsProjectsView />
      </el-tab-pane>
      <el-tab-pane name="settings" label="Проекты для синхронизации" lazy>
        <CallsProjectsSettingsView />
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import CallsProjectsView from './CallsProjectsView.vue'
import CallsProjectsSettingsView from './CallsProjectsSettingsView.vue'

const route = useRoute()
const router = useRouter()
const activeTab = computed({
  get: () => route.query.tab === 'settings' ? 'settings' : 'leads',
  set: (tab) => router.replace({ query: { ...route.query, tab: tab === 'settings' ? 'settings' : undefined } })
})
</script>

<style scoped>
.projects-page {
  --projects-action-bg: #1E2229;
  --projects-action-hover: var(--el-text-color-regular);
  --projects-action-text: var(--el-bg-color);
  min-width: 0;
  color: var(--el-text-color-primary);
}

html.dark .projects-page {
  --projects-action-bg: var(--el-text-color-primary);
}

.projects-page-heading {
  padding: 16px 24px 0;
  border: 1px solid var(--el-border-color-lighter);
  border-bottom: 0;
  border-radius: 12px 12px 0 0;
  background: var(--el-bg-color);
}

.projects-page-heading h1 { margin: 0; font-size: 24px; line-height: 1.25; }
.projects-page-heading p { margin: 6px 0 0; color: var(--el-text-color-secondary); font-size: 13px; }

.projects-page-tabs :deep(.el-tabs__header) {
  margin: 0 0 12px;
  padding: 14px 24px 12px;
  border: 1px solid var(--el-border-color-lighter);
  border-top: 0;
  border-radius: 0 0 12px 12px;
  background: var(--el-bg-color);
}

.projects-page-tabs :deep(.el-tabs__nav-wrap) { margin-bottom: 0; }
.projects-page-tabs :deep(.el-tabs__nav-wrap::after),
.projects-page-tabs :deep(.el-tabs__active-bar),
.projects-page-tabs :deep(.el-tabs__item.is-active::after) { display: none; }
.projects-page-tabs :deep(.el-tabs__nav) {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 10px;
  background: var(--el-fill-color-light);
}
.projects-page-tabs :deep(.el-tabs__header .el-tabs__nav .el-tabs__item) {
  height: auto;
  padding: 6px 14px;
  border-radius: 7px;
  color: var(--el-text-color-secondary);
  font-size: 13px;
  font-weight: 500;
  line-height: 18px;
  cursor: pointer;
  transition: background-color 0.2s, color 0.2s, box-shadow 0.2s;
}
.projects-page-tabs :deep(.el-tabs__header .el-tabs__nav .el-tabs__item:hover) { color: var(--el-text-color-primary); }
.projects-page-tabs :deep(.el-tabs__header .el-tabs__nav .el-tabs__item.is-active) {
  background: var(--el-bg-color);
  color: var(--el-text-color-primary);
  font-weight: 600;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}
.projects-page-tabs :deep(.el-tabs__header .el-tabs__nav .el-tabs__item:focus-visible) {
  outline: 2px solid var(--el-text-color-secondary);
  outline-offset: -2px;
}
@media (max-width: 570px) {
  .projects-page-heading, .projects-page-tabs :deep(.el-tabs__header) { padding-inline: 12px; }
  .projects-page-tabs :deep(.el-tabs__header .el-tabs__nav .el-tabs__item) { padding-inline: 8px; }
}

.projects-page :deep(.projects-panel) {
  min-width: 0;
  padding: 16px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 12px;
  background: var(--el-bg-color);
}

.projects-page :deep(.project-button) {
  height: 38px;
  margin: 0;
  border: 1px solid var(--el-border-color);
  border-radius: 8px;
  background: var(--el-bg-color);
  color: var(--el-text-color-primary);
}

.projects-page :deep(.project-button:hover:not(.is-disabled)) { background: var(--el-fill-color-light); }
.projects-page :deep(.project-button:focus-visible) { outline: 2px solid var(--el-text-color-secondary); }
.projects-page :deep(.project-button--main) {
  border-color: var(--projects-action-bg);
  background: var(--projects-action-bg);
  color: var(--projects-action-text);
}

.projects-page :deep(.project-button--main:hover:not(.is-disabled)) {
  border-color: var(--projects-action-hover);
  background: var(--projects-action-hover);
  color: var(--projects-action-text);
}

.projects-page :deep(.project-delete-button) { width: 32px; height: 32px; padding: 0; }
.projects-page :deep(.project-delete-button:hover:not(.is-disabled)) {
  border-color: var(--el-color-danger);
  color: var(--el-color-danger);
}

.projects-page :deep(.project-field .el-input__wrapper),
.projects-page :deep(.project-field .el-select__wrapper),
.projects-page :deep(.project-field.el-range-editor) {
  box-sizing: border-box;
  height: 38px;
  min-height: 38px;
  border-radius: 8px;
}

.projects-page :deep(.project-field .el-select__wrapper),
.projects-page :deep(.project-field .el-select__selection) { flex-wrap: nowrap; overflow: hidden; }
.projects-page :deep(.project-field .el-select__selected-item) { min-width: 0; }
.projects-page :deep(.project-field .el-select__collapse-item) { flex-shrink: 0; }
.projects-page :deep(.project-table) { width: 100%; border-radius: 8px; box-shadow: none; }
.projects-page :deep(.project-table .el-table__cell) { height: auto; }
.projects-page :deep(.project-numeric) { font-variant-numeric: tabular-nums; }
.projects-page :deep(.project-placeholder) { color: var(--el-text-color-placeholder); }
</style>

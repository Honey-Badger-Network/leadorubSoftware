<template>
  <div class="home-page">
    <PageHeader
      eyebrow="Рабочее пространство"
      title="HBA · Лидорубы"
      description="Единый центр для работы с лидами, контроля показателей и аналитики команды."
    >
      <template #actions>
        <span class="home-page__user">{{ userName || 'Пользователь' }}</span>
      </template>
    </PageHeader>

    <section v-if="isAdmin" class="admin-panel">
      <div class="admin-panel__heading">
        <div>
          <span>Служебные операции</span>
          <h2>Обновление данных</h2>
          <p>Выберите дату и запустите нужный процесс синхронизации.</p>
        </div>
        <el-input :disabled="isLoading" v-model="gte" type="date" class="admin-panel__date" />
      </div>

      <div class="admin-actions">
        <button
          v-for="action in updateActions"
          :key="action.value"
          class="admin-action"
          :disabled="isLoading || action.disabled"
          @click="startUpdateUsersStats(action.value)"
        >
          <span class="admin-action__index">{{ action.index }}</span>
          <span>
            <strong>{{ action.title }}</strong>
            <small>{{ action.description }}</small>
          </span>
          <span class="admin-action__arrow">→</span>
        </button>
      </div>
    </section>

    <section v-else class="welcome-panel">
      <span>Добро пожаловать</span>
      <h2>{{ userName }}</h2>
      <p>Используйте меню слева, чтобы перейти к лидам, зарплатной и личной статистике.</p>
    </section>

  </div>
</template>

<script>

  import dayjs from 'dayjs'

  import { ElMessage } from 'element-plus';


  export default {

    data() {
      return {
        gte: dayjs(new Date).format('YYYY-MM-DD'),
        userData: null,
        userName: '',
        userRank: '',
        isAdmin: false,
        isLoading: false,
        updateActions: [
          { index: '01', value: 'updateSalary', title: 'Обновить зарплатную', description: 'Пересчитать показатели и выплаты' },
          { index: '02', value: 'updateLeads', title: 'Обновить лиды', description: 'Синхронизировать данные по лидам', disabled: true },
          { index: '03', value: 'updateBonuses', title: 'Обновить бонусы', description: 'Актуализировать начисленные бонусы' },
          { index: '04', value: 'updateTransfers', title: 'Обновить переводы', description: 'Загрузить лиды и холды из интеграций' },
          { index: '05', value: 'reconcileHolds', title: 'Запустить сверку', description: 'Сверить холды за 7 дней до выбранной даты' }
        ]
      }
    },
    methods: {
      async startUpdateUsersStats(mode) {
        if (this.isLoading) return
        if (!this.gte) {
          ElMessage.warning('Выберите дату')
          return
        }
        try {

          this.isLoading = true

          const endpoint = {
            updateTransfers: 'api/transfers/sync',
            reconcileHolds: 'api/transfers/reconcile'
          }[mode]
          const response = endpoint
            ? await this.$store.dispatch('createDataList', {
                col: endpoint,
                data: { date: this.gte }
              })
            : await this.$store.dispatch('getDataList', {
                col: 'api/salary/updateInfo',
                params: { gte: this.gte, mode }
              })

          ElMessage({
            message: response.msg,
            type: response.result?.pendingDates?.length ? 'warning' : 'success',
          });

        } catch (e) {
          console.log(e.message)

          ElMessage({
            message: e.response?.data?.msg || e.message,
            type: 'error',
          });
        } finally {
          this.isLoading = false
        }
      }
    },
    beforeMount() {

      const user = this.$store.getters.getUserObject

      if (user) {
        this.userData = user
        this.userName = this.userData.name,
        this.userRank = this.userData?.rankName ?? null

        this.isAdmin = this.userRank === 'admin' ? true : false
      }

    }

  }

</script>

<style scoped>
.home-page__user {
  padding: 10px 14px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 12px;
  background: var(--el-fill-color-light);
  color: var(--el-text-color-regular);
  font-size: 13px;
  font-weight: 750;
}

.admin-panel,
.welcome-panel {
  padding: clamp(22px, 3vw, 32px);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 16px;
  background: var(--el-bg-color);
  box-shadow: 0 4px 18px rgba(30, 41, 59, 0.045);
}

.admin-panel__heading {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
  margin-bottom: 24px;
}

.admin-panel__heading span,
.welcome-panel > span {
  color: var(--el-text-color-secondary);
  font-size: 11px;
  font-weight: 850;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.admin-panel h2,
.welcome-panel h2 {
  margin: 6px 0;
  color: var(--el-text-color-primary);
  font-size: 24px;
  letter-spacing: -0.03em;
}

.admin-panel p,
.welcome-panel p {
  margin: 0;
  color: var(--el-text-color-secondary);
  font-size: 13px;
}

.admin-panel__date {
  width: 220px;
}

.admin-actions {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.admin-action {
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  gap: 13px;
  min-width: 0;
  padding: 18px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 15px;
  background: var(--el-bg-color);
  color: var(--el-text-color-primary);
  text-align: left;
  cursor: pointer;
  transition: border-color 0.2s ease, box-shadow 0.2s ease, transform 0.2s ease;
}

.admin-action:hover:not(:disabled) {
  border-color: var(--el-border-color);
  box-shadow: 0 6px 18px rgba(30, 41, 59, 0.065);
  transform: translateY(-1px);
}

.admin-action:disabled {
  cursor: wait;
  opacity: 0.55;
}

.admin-action__index {
  display: grid;
  width: 35px;
  height: 35px;
  place-items: center;
  border-radius: 11px;
  background: var(--el-fill-color-light);
  color: var(--el-text-color-regular);
  font-size: 11px;
  font-weight: 850;
}

.admin-action strong,
.admin-action small {
  display: block;
}

.admin-action strong {
  font-size: 13px;
}

.admin-action small {
  margin-top: 4px;
  color: var(--el-text-color-secondary);
  font-size: 11px;
}

.admin-action__arrow {
  color: var(--el-text-color-secondary);
  font-size: 20px;
}

@media (max-width: 980px) {
  .admin-actions {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 620px) {
  .admin-panel__heading {
    align-items: stretch;
    flex-direction: column;
  }

  .admin-panel__date {
    width: 100%;
  }
}
</style>

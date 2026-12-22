<template>
    <PageHeader
        eyebrow="Мотивация команды"
        :title="title"
        class="bonuses-header"
    >
      <template #actions><el-button class="bonus-primary" @click="isShowModalToBonus = true"><el-icon><Plus /></el-icon><span>Создать бонус</span></el-button></template>
    </PageHeader>

    <PagePanel
        title="Период начислений"
        compact
        class="bonuses-filter-panel"
    >
    <div class="bonus-filter-row">
        <el-date-picker v-model="gte" type="date" placeholder="Начало" format="DD.MM.YYYY" value-format="YYYY-MM-DD" class="bonus-date-picker" />
        <el-date-picker v-model="lte" type="date" placeholder="Конец" format="DD.MM.YYYY" value-format="YYYY-MM-DD" class="bonus-date-picker" />
        <el-button :class="{ 'period-active': activePeriod === 'today' }" @click="setQuickPeriod('today')">Сегодня</el-button>
        <el-button :class="{ 'period-active': activePeriod === 'yesterday' }" @click="setQuickPeriod('yesterday')">Вчера</el-button>
        <el-button :class="{ 'period-active': activePeriod === 'week' }" @click="setQuickPeriod('week')">Неделя</el-button>
        <el-button :class="{ 'period-active': activePeriod === 'month' }" @click="setQuickPeriod('month')">Месяц</el-button>
        <el-button class="bonus-primary" @click="fetchBonuses">Найти</el-button>
    </div>
    </PagePanel>

    <PagePanel
        eyebrow="Начисления"
        title="История бонусов"
        class="bonuses-history-panel"
    >
      <template #actions><div class="bonus-period-total">Итого за период: {{ formatSignedMoney(totalBonus) }}</div></template>
    <div v-if="bonusesData" class="page-table-panel">
        <el-table :data="bonusesData" style="width:100%" table-layout="fixed">
            <el-table-column label="Лидоруб" prop="bonusUserName" :min-width="220"><template #default="{ row }"><div class="bonus-user-cell"><el-avatar :size="28" :class="bonusAvatarClass(row.bonusUserName)">{{ getInitials(row.bonusUserName) }}</el-avatar><span>{{ row.bonusUserName }}</span></div></template></el-table-column>
            <el-table-column label="Дата" prop="bonusDate" :width="130"><template #default="{ row }">{{ formatBonusDate(row.bonusDate) }}</template></el-table-column>
            <el-table-column label="Тип бонуса" prop="bonusType" :width="140">
                <template #default="{ row }">
                    <el-tag :type="row.bonusType === 'clearBonus' ? 'success' : 'info'" effect="light" round>{{ bonusTypeLabel(row.bonusType) }}</el-tag>
                </template>
            </el-table-column>
            <el-table-column label="Название" prop="bonusText" :min-width="200"></el-table-column>
            <el-table-column label="Бонус" prop="bonusValue" :width="140" align="right" header-align="right">
                <template #default="{ row }">
                    <strong class="bonus-value">{{ formatSignedMoney(row.bonusValue) }}</strong>
                </template>
            </el-table-column>
            <el-table-column label="Действия" width="110" align="right" header-align="right">
                <template #default="{ row }">
                  <div class="bonus-actions">
                    <el-button circle class="bonus-icon-button" aria-label="Редактировать бонус" title="Редактировать" @click="openEditBonus(row)">
                        <el-icon><Edit /></el-icon>
                    </el-button>
                    <el-button circle class="bonus-icon-button bonus-delete-button" aria-label="Удалить бонус" title="Удалить" @click="confirmDeleteBonus(row)">
                        <el-icon><Delete /></el-icon>
                    </el-button>
                  </div>
                </template>
            </el-table-column>
        </el-table>
    </div>
    <el-empty v-else description="Выберите период и загрузите бонусы" />
    </PagePanel>

    <el-dialog title="Создать ручной бонус" v-model="isShowModalToBonus" width="480px" class="bonus-dialog">
        <el-form :model="newHandBonus" label-position="top" class="bonus-form">
          <el-row :gutter="12">
            <el-col :span="12"><el-form-item label="Дата"><el-date-picker v-model="newHandBonus.bonusDate" type="date" value-format="YYYY-MM-DD" /></el-form-item></el-col>
            <el-col :span="12"><el-form-item label="Сумма бонуса, ₽"><el-input v-model.number="newHandBonus.bonusValue" type="number" /></el-form-item></el-col>
          </el-row>
          <el-form-item label="Тип / Название"><el-select v-model="newHandBonus.bonusText"><el-option v-for="type in allBonusTexts" :key="type" :label="type" :value="type" /></el-select></el-form-item>
          <el-form-item label="Лидоруб"><FormItemSelect v-if="usersList.length > 0" v-model="newHandBonus.bonusUserName" :options="usersList" valueKey="name" labelKey="name" /></el-form-item>
        </el-form>
        <template #footer><div class="bonus-dialog-footer"><el-button class="bonus-cancel" @click="isShowModalToBonus = false">Отмена</el-button><el-button class="bonus-primary" @click="createNewHandBonus">Создать бонус</el-button></div></template>
    </el-dialog>

    <el-dialog title="Редактировать бонус" v-model="isShowEditBonus" width="480px" class="bonus-dialog">
        <el-form v-if="editingBonus" :model="editingBonus" label-position="top" class="bonus-form">
          <el-row :gutter="12">
            <el-col :span="12"><el-form-item label="Дата"><el-date-picker v-model="editingBonus.bonusDate" type="date" value-format="YYYY-MM-DD" /></el-form-item></el-col>
            <el-col :span="12"><el-form-item label="Сумма бонуса, ₽"><el-input v-model.number="editingBonus.bonusValue" type="number" /></el-form-item></el-col>
          </el-row>
          <el-form-item label="Тип / Название"><el-select v-model="editingBonus.bonusText"><el-option v-for="type in allBonusTexts" :key="type" :label="type" :value="type" /></el-select></el-form-item>
          <el-form-item label="Лидоруб"><FormItemSelect v-if="usersList.length > 0" v-model="editingBonus.bonusUserName" :options="usersList" valueKey="name" labelKey="name" /></el-form-item>
        </el-form>
        <template #footer><div class="bonus-dialog-footer"><el-button class="bonus-cancel" @click="isShowEditBonus = false">Отмена</el-button><el-button class="bonus-primary" :loading="savingBonus" @click="saveEditedBonus">Сохранить</el-button></div></template>
    </el-dialog>

</template>

<script>

    import dayjs from 'dayjs';

    import { ElMessage, ElMessageBox } from 'element-plus';
    import { Delete, Edit, Plus } from '@element-plus/icons-vue'
    import FormItemSelect from '../components/FormItemSelect.vue'


    export default {
        data() {
            return {
                title: "Бонусы",
                gte: dayjs(new Date).format('YYYY-MM-DD'),
                lte: dayjs(new Date).format('YYYY-MM-DD'),
                activePeriod: 'today',
                bonusesData: null,
                isShowModalToBonus: false,
                isShowEditBonus: false,
                editingBonus: null,
                savingBonus: false,
                allBonusTexts: ['Ручной бонус'],
                bonusesTypes: [{type: 'handBonus', text: 'Ручной бонус'}],
                usersList: [],
                newHandBonus: {
                    bonusDate: dayjs(new Date).format('YYYY-MM-DD'),
                    bonusType: null,
                    bonusText: null,
                    bonusValue: 500,
                    bonusUserName: null,
                    bonusUserId: null,
                    userEmail: null,
                }
            }
        },
        components: {
            FormItemSelect,
            Delete,
            Edit,
            Plus
        },
        computed: {
            totalBonus() {
                return (this.bonusesData || []).reduce((total, bonus) => total + (Number(bonus.bonusValue) || 0), 0)
            }
        },
        methods: {
            formatBonusDate(value) {
                const date = dayjs(value)
                return date.isValid() ? date.format('DD.MM.YYYY') : value
            },
            formatSignedMoney(value) {
                const amount = Number(value) || 0
                const formatted = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 }).format(Math.abs(amount))
                return `${amount < 0 ? '− ' : '+ '}${formatted} ₽`
            },
            bonusTypeLabel(type) {
                return type === 'clearBonus' ? 'За чистую' : type === 'handBonus' ? 'Ручной' : type || '—'
            },
            getInitials(name) {
                return (name || '?').trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase()
            },
            bonusAvatarClass(name) {
                const classes = ['bonus-avatar--primary', 'bonus-avatar--success', 'bonus-avatar--warning', 'bonus-avatar--info']
                const hash = [...(name || '?')].reduce((sum, char) => sum + char.charCodeAt(0), 0)
                return classes[hash % classes.length]
            },
            async setQuickPeriod(period) {
                const today = dayjs()
                this.activePeriod = period
                if (period === 'today') this.gte = this.lte = today.format('YYYY-MM-DD')
                if (period === 'yesterday') this.gte = this.lte = today.subtract(1, 'day').format('YYYY-MM-DD')
                if (period === 'week') { this.gte = today.startOf('week').format('YYYY-MM-DD'); this.lte = today.endOf('week').format('YYYY-MM-DD') }
                if (period === 'month') { this.gte = today.startOf('month').format('YYYY-MM-DD'); this.lte = today.endOf('month').format('YYYY-MM-DD') }
                await this.fetchBonuses()
            },
            async fetchBonuses() {
                try {
                    const response = await this.$store.dispatch('getDataList', {
                        col: 'api/bonuses/getAll',
                        params: {
                            gte: this.gte,
                            lte: this.lte
                        }
                    })
                    this.bonusesData = response.data
                    console.log(this.bonusesData, '!!!!')
                } catch (e) {
                    console.log(e.message)
                }
            },
            async fetchLidorubs() {
                try {
                    const response = await this.$store.dispatch('getDataList', {
                        col: 'api/users/getList',
                        params: {}
                    })
                    this.usersList = response.data || []
                } catch (e) {
                    console.log(e.message)
                }
            },
            async createNewHandBonus() {
                try {

                    console.log(this.newHandBonus)


                    let typeBonusObject = this.bonusesTypes.find((item) => {
                        return item.text === this.newHandBonus.bonusText
                    })

                    let userObject = this.usersList.find((user) => {
                        return user.name === this.newHandBonus.bonusUserName
                    })

                    if (typeBonusObject) {
                        this.newHandBonus.bonusType = typeBonusObject.type
                    }

                    if (userObject) {
                        this.newHandBonus.bonusUserId = userObject._id
                        this.newHandBonus.userEmail = userObject.email
                    }

                    console.log(this.newHandBonus)

                    const result = await this.$store.dispatch('createDataList', {
                        col: 'api/bonuses/createHand',
                        data: {
                            newHandBonus: this.newHandBonus
                        }
                    })

                    ElMessage({
                        message: result.msg,
                        type: 'success',
                    });

                    this.isShowModalToBonus = false

                } catch (e) {
                    console.log(e.message)
                    ElMessage({
                        message: e.message,
                        type: 'error',
                    })
                }
            },
            openEditBonus(row) {
                this.editingBonus = { ...row }
                this.isShowEditBonus = true
            },
            async saveEditedBonus() {
                if (!this.editingBonus) return
                const user = this.usersList.find(item => item.name === this.editingBonus.bonusUserName)
                if (!user) {
                    ElMessage.error('Выберите пользователя')
                    return
                }
                this.savingBonus = true
                try {
                    const result = await this.$store.dispatch('updateDataList', {
                        col: `api/bonuses/${this.editingBonus._id}`,
                        data: {
                            bonusDate: this.editingBonus.bonusDate,
                            bonusText: this.editingBonus.bonusText,
                            bonusValue: Number(this.editingBonus.bonusValue),
                            bonusUserId: user._id,
                            bonusUserName: user.name,
                            userEmail: user.email
                        }
                    })
                    ElMessage.success(result.msg || 'Бонус обновлён')
                    this.isShowEditBonus = false
                    await this.fetchBonuses()
                } catch (e) {
                    ElMessage.error(e.response?.data?.msg || e.message || 'Не удалось обновить бонус')
                } finally {
                    this.savingBonus = false
                }
            },
            async confirmDeleteBonus(row) {
                try {
                    await ElMessageBox.confirm(
                        `Удалить бонус для ${row.bonusUserName} от ${row.bonusDate}?`,
                        'Подтверждение удаления',
                        { type: 'warning', confirmButtonText: 'Удалить', cancelButtonText: 'Отмена' }
                    )
                    const result = await this.$store.dispatch('deleteDataList', {
                        col: `api/bonuses/${row._id}`
                    })
                    ElMessage.success(result.msg || 'Бонус удалён')
                    await this.fetchBonuses()
                } catch (e) {
                    if (e !== 'cancel' && e !== 'close') {
                        ElMessage.error(e.response?.data?.msg || e.message || 'Не удалось удалить бонус')
                    }
                }
            }
        },
        async beforeMount() {
            await this.fetchLidorubs()
            this.newHandBonus.bonusText = this.allBonusTexts[0]
            this.newHandBonus.bonusUserName = this.usersList[0]?.name || null
        }
    }

</script>

<style scoped>
.bonus-value {
    color: var(--el-color-success);
    font-size: 14px;
    font-variant-numeric: tabular-nums;
    font-weight: 600;
}
.bonuses-header { margin-bottom:12px !important; padding:16px 24px !important; }
.bonuses-header h1 { margin-bottom:0 !important; }
.bonuses-header p { display:none; }
.bonuses-filter-panel { padding:16px 24px !important; margin-bottom:16px !important; }
.bonuses-filter-panel :deep(.page-panel__header) { margin-bottom:12px; padding-bottom:10px; }
.bonuses-filter-panel :deep(.page-panel__eyebrow), .bonuses-history-panel :deep(.page-panel__eyebrow) { display:none; }
.bonuses-filter-panel h2 { margin:0; font-size:18px; }
.bonus-filter-row { display:flex; align-items:center; gap:12px; flex-wrap:wrap; }
.bonus-date-picker { width:160px !important; }
.bonus-filter-row :deep(.el-input__wrapper), .bonus-filter-row :deep(.el-button) { min-height:38px; height:38px; border-radius:8px; }
.bonus-filter-row :deep(.el-button:not(.bonus-primary)) { color:var(--el-text-color-regular); border-color:var(--el-border-color); background:var(--el-bg-color); }
.bonus-filter-row :deep(.el-button.period-active) { color:var(--el-text-color-primary); background:var(--el-fill-color-light); }
.bonus-primary { height:38px !important; border-radius:8px !important; border-color:#1e2229 !important; color:var(--el-bg-color) !important; background:#1e2229 !important; }
html.dark .bonus-primary { border-color:var(--el-color-primary) !important; color:var(--el-color-white) !important; background:var(--el-color-primary) !important; }
.bonuses-history-panel :deep(.page-panel__header) { margin-bottom:12px; padding-bottom:12px; }
.bonuses-history-panel h2 { margin:0; font-size:18px; }
.bonus-period-total { color:var(--el-text-color-primary); font-size:14px; font-weight:700; font-variant-numeric:tabular-nums; }
.bonus-user-cell { display:flex; align-items:center; gap:9px; }
.bonus-avatar--primary { color:var(--el-color-primary); background:var(--el-color-primary-light-8); }
.bonus-avatar--success { color:var(--el-color-success); background:var(--el-color-success-light-8); }
.bonus-avatar--warning { color:var(--el-color-warning); background:var(--el-color-warning-light-8); }
.bonus-avatar--info { color:var(--el-color-info); background:var(--el-color-info-light-8); }
.bonus-actions { display:flex; justify-content:flex-end; gap:6px; }
.bonus-icon-button { width:32px; height:32px; padding:0; border-radius:8px; color:var(--el-text-color-regular); border-color:var(--el-border-color); background:var(--el-bg-color); }
.bonus-delete-button:hover { color:var(--el-color-danger) !important; border-color:var(--el-color-danger) !important; background:var(--el-color-danger-light-9) !important; }
.bonus-dialog :deep(.el-dialog__header) { display:flex; align-items:center; min-height:56px; padding:16px 24px; border-bottom:1px solid var(--el-border-color-lighter); }
.bonus-dialog :deep(.el-dialog__headerbtn) { top:0; height:56px; }
.bonus-dialog :deep(.el-dialog__body) { padding:20px 24px; color:var(--el-text-color-primary); }
.bonus-dialog :deep(.el-dialog__footer) { padding:0 24px 20px; }
.bonus-form :deep(.el-form-item) { margin-bottom:18px; }
.bonus-form :deep(.el-input), .bonus-form :deep(.el-select), .bonus-form :deep(.el-date-editor) { width:100%; }
.bonus-form :deep(.el-input__wrapper), .bonus-form :deep(.el-select__wrapper) { min-height:38px; border-radius:8px; }
.bonus-dialog-footer { display:flex; justify-content:flex-end; gap:8px; padding-top:14px; border-top:1px solid var(--el-border-color-lighter); }
.bonus-cancel { height:38px; border-radius:8px; color:var(--el-text-color-regular); border-color:var(--el-border-color); background:var(--el-bg-color); }
</style>

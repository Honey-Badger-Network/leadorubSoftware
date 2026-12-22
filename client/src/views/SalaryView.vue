<template>
    <PageHeader
        eyebrow="Финансы команды"
        title="Зарплатная"
        class="salary-header"
        description="Расчёт выплат, бонусов и эффективности сотрудников за выбранный период."
    >
        <template #actions>
            <el-button v-if="userRole === 'admin' && leadorubsTop" class="salary-neutral" @click="openModalWithBest"><el-icon><TrophyBase /></el-icon><span>Лучший лидоруб</span></el-button>
            <el-button v-if="userRole === 'admin'" class="salary-primary" :loading="isExporting" :disabled="!canExport" @click="exportExcel">Скачать в Excel</el-button>
        </template>
    </PageHeader>


    <PagePanel
        title="Параметры расчёта"
        compact
        class="salary-params"
    >
    <el-date-picker v-model="dateRange" type="daterange" range-separator="—" start-placeholder="Начало" end-placeholder="Конец" format="DD.MM.YYYY" value-format="YYYY-MM-DD" class="salary-date-range" />

    <div class="page-action-panel">
        <!-- easy buttons -->
        <el-button :class="{ 'period-active': activePeriod === 'today' }" @click="easyGetSalary('today')">Сегодня</el-button>
        <el-button :class="{ 'period-active': activePeriod === 'yesterday' }" @click="easyGetSalary('yesterday')">Вчера</el-button>
        <el-button :class="{ 'period-active': activePeriod === 'week' }" @click="easyGetSalary('week')">Неделя</el-button>
        <el-button :class="{ 'period-active': activePeriod === 'prevWeek' }" @click="easyGetSalary('prevWeek')">Прошлая неделя</el-button>
        <el-button :class="{ 'period-active': activePeriod === 'month' }" @click="easyGetSalary('month')">Месяц</el-button>
        <el-button :class="{ 'period-active': activePeriod === 'prevMonth' }" @click="easyGetSalary('prevMonth')">Прошлый месяц</el-button>
    </div>

    <div v-if="userRank === 'admin'" class="page-action-row">
        <el-button type="primary" plain @click="isShowClearCalculation = true">Проверить чистую</el-button>
    </div>
    </PagePanel>

    <PagePanel
        title="Расчёт по сотрудникам"
        class="salary-table-panel"
    >
    <el-table :data="salaryTableData" style="width: 100%" :row-class-name="salaryRowClass" @row-click="handleSalaryRowClick">
        <el-table-column :width="userColumnWidth" fixed="left"  prop="name" label="Имя">
            <template #header>
                <div style="display: flex; align-items: center; justify-content: space-between;">
                    <span>Имя</span>
                    <el-button v-if="isMobile" size="mini" circle @click="toggleWidthColumn">
                        <el-icon>
                            <ArrowRight v-if="showFullUserCol === true" />
                            <ArrowDown v-if="showFullUserCol === false" />
                        </el-icon>
                    </el-button>
                </div>
            </template>
            <template #default="{ row }">
                <div class="login-container">
                    <el-avatar v-if="row.email !== 'total@total.com'" :size="28" :class="salaryAvatarClass(row.name)">{{ getInitials(row.name) }}</el-avatar>
                    <span class="header-ellipsis">{{ row.name }}</span>
                </div>
            </template>
        </el-table-column>
        <!-- <el-table-column prop="email" label="Логин"></el-table-column> -->
        <el-table-column class-name="salary-numeric" :width="100" prop="countCalls" label="Звонки"></el-table-column>
        <el-table-column class-name="salary-numeric" :width="100" prop="countLeads" label="Лиды"></el-table-column>
        <el-table-column class-name="salary-numeric" :width="100" prop="countTargets" label="Целевые"></el-table-column>
        <el-table-column class-name="salary-numeric" :width="100" prop="countHolds" label="Холды"></el-table-column>

        <el-table-column class-name="salary-numeric salary-ctr-divider" :width="100" prop="countHolds" label="CTR">
            <template #default="{ row }">
                <el-tag :type="row.countHolds > 0 ? 'success' : 'info'" round>
                    {{ row.countHolds > 0 && row.countTargets > 0 ? Math.round(row.countHolds / row.countTargets * 100) : 0 }}%
                </el-tag>
            </template>
        </el-table-column>
<!-- 
        <el-table-column v-if="userRole === 'admin'" label="Роль" prop="role">
            <template #default="{ row }">
                <el-tag :type="getRoleName(row).type">{{ getRoleName(row).name }}</el-tag>
            </template>
        </el-table-column> -->

        <el-table-column class-name="salary-numeric" :width="120" prop="salaryToLeads" label="ЗП за лиды"><template #default="{ row }">{{ formatMoney(row.salaryToLeads) }}</template></el-table-column>

        <el-table-column class-name="salary-numeric" :min-width="120" v-if="userRole === 'admin'" prop="sumHold" label="Сумма холдов"><template #default="{ row }">{{ formatMoney(row.sumHold) }}</template></el-table-column>
        <el-table-column class-name="salary-numeric" :width="120" prop="salary" label="Зарплата"><template #default="{ row }">{{ formatMoney(row.salary) }}</template></el-table-column>
        <!-- TODO вместо scriptBonus потом отрендерить bonusTenPercents он будет 0 или реал значение если lte ставится на последний день месяца -->
        <!-- TODO это значение поставить перед новой мотивацией -->
        <el-table-column class-name="salary-numeric" :width="110" prop="scriptBonus" label="Бонус"><template #default="{ row }">{{ formatMoney(row.scriptBonus) }}</template></el-table-column>
        <el-table-column class-name="salary-numeric salary-emphasis" :width="120" prop="salary + scriptBonus" label="Итого ЗП">
            <template #default="{ row }">
                <el-text tag="b">{{ formatMoney(row.salary + row.scriptBonus) }}</el-text>
            </template>
        </el-table-column>
        <el-table-column v-if="userRole === 'admin'" class-name="salary-numeric salary-emphasis" label="Чистая" :width="120">
            <template #default="{ row }">
                <el-text tag="b" :class="row.financeClear < 0 ? 'salary-net-negative' : row.financeClear > 0 ? 'salary-net-positive' : 'salary-net-zero'">{{ formatMoney(row.financeClear) }}</el-text>
            </template>
        </el-table-column>
        <!-- <el-table-column v-if="userRole === 'admin'" label="Старая чистая" :width="120">
            <template #default="{ row }">
                <el-text tag="b" :type="row.clear >= 0 ? 'success' : 'danger'">{{ new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 }).format(row.clear || 0) }}</el-text>
            </template>
        </el-table-column> -->
        <el-table-column v-if="userRole === 'admin'" label="Правила расчёта" :width="140" align="center">
            <template #default="{ row }">
                <el-tooltip v-if="row.email !== 'total@total.com'" content="Формула расчёта" placement="top">
                    <el-button class="salary-formula-button" aria-label="Правила расчёта новой чистой" @click.stop="openFinanceRules(row)">
                        <el-icon><Document /></el-icon>
                    </el-button>
                </el-tooltip>
            </template>
        </el-table-column>
    </el-table>
    </PagePanel>


    <SalaryFinanceDialog v-if="userRole === 'admin'" v-model="financeRulesVisible" :user="financeRulesUser" />

    <el-dialog :title="topDialogTitle" v-model="modalWithBestLidorub" width="460px" class="salary-dialog">
        <div v-for="(user, idx) in leadorubsTop" :key="user.name" class="salary-top-row">
            <div class="salary-top-person"><span class="salary-place" :class="`salary-place--${idx + 1}`">{{ idx + 1 }}</span><el-avatar :size="36" class="salary-top-avatar">{{ getInitials(user.name) }}</el-avatar><strong>{{ user.name }}</strong></div>
            <strong class="salary-top-value">{{ formatMoney(user.clear) }} ₽</strong>
        </div>
    </el-dialog>
    
</template>

<style>

.header-ellipsis {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    margin-left: 10px;
}

.leadCarder {
    border: solid 2px black;
    margin-bottom: 10px;
    padding-left: 10px;
    border-radius: 20px;
}

.comment-tooltip {
    max-width: 150px;
    text-wrap: wrap;
}

.avatar-preview {
    margin-top: 20px;
    margin-bottom: 20px;
}
  
.avatar-preview img {
    width: 100px;
    height: 100px;
    object-fit: cover;
    border-radius: 50%;
}
  
.user-avatar {
    width: 30px;
    height: 30px;
    object-fit: cover;
    border-radius: 50%;
}
  
.user-icon {
    width: 40px !important;
    height: 40px !important;
}

.icon-self {
    width: 20px !important;
    height: 20px !important;
}

.login-container {
    display: flex;
    align-items: center;
    float: left !important;
}

.salary-total {
    color: var(--el-text-color-primary);
}

.salary-positive {
    color: var(--el-color-success);
}

.salary-negative {
    color: var(--el-color-danger);
}

.salary-header { padding:16px 24px !important; }
.salary-params { padding:16px 24px !important; }
.salary-date-range { width:320px !important; }
.salary-params .page-action-panel { margin-top:12px; }
.salary-params .page-panel__header { margin-bottom:12px; padding-bottom:10px; }
.salary-primary { height:38px; border-radius:8px !important; border-color:#1e2229 !important; color:var(--el-bg-color) !important; background:#1e2229 !important; }
html.dark .salary-primary { border-color:var(--el-color-primary) !important; color:var(--el-color-white) !important; background:var(--el-color-primary) !important; }
.salary-neutral { height:38px; border-radius:8px !important; color:var(--el-text-color-primary); border-color:var(--el-border-color); background:var(--el-bg-color); }
.page-action-panel .el-button { height:34px; border-radius:8px; color:var(--el-text-color-regular); border-color:var(--el-border-color); background:var(--el-bg-color); }
.page-action-panel .el-button.period-active { color:var(--el-text-color-primary); background:var(--el-fill-color-light); border-color:var(--el-text-color-secondary); }
.salary-table-panel .page-panel__header { margin-bottom:12px; padding-bottom:12px; }
.salary-table-panel .page-panel__eyebrow { display:none; }
.salary-table-panel h2 { margin:0; font-size:18px; }
.salary-table-panel .el-table th.el-table__cell { background:var(--el-fill-color-light) !important; color:var(--el-text-color-secondary); }
.salary-table-panel .el-table td.salary-numeric .cell { font-variant-numeric:tabular-nums; }
.salary-table-panel .el-table td.salary-ctr-divider { border-right:1px solid var(--el-border-color-lighter); }
.salary-table-panel .el-table th.salary-ctr-divider { border-right:1px solid var(--el-border-color-lighter); }
.salary-table-panel .el-table td.salary-emphasis .cell { font-weight:600; }
.salary-net-negative { color:var(--el-color-danger) !important; }
.salary-net-positive { color:var(--el-color-success) !important; }
.salary-net-zero { color:var(--el-text-color-primary) !important; }
.salary-avatar--primary { color:var(--el-color-primary); background:var(--el-color-primary-light-8); }
.salary-avatar--success { color:var(--el-color-success); background:var(--el-color-success-light-8); }
.salary-avatar--warning { color:var(--el-color-warning); background:var(--el-color-warning-light-8); }
.salary-avatar--info { color:var(--el-color-info); background:var(--el-color-info-light-8); }
.salary-table-panel .user-avatar { width:28px; height:28px; flex:0 0 28px; }
.salary-table-panel .el-table__row:not(.salary-total-row) { cursor:pointer; }
.salary-table-panel .el-table__row.salary-total-row > td { border-top:2px solid var(--el-border-color) !important; background:var(--el-fill-color-light) !important; font-weight:700; }
.salary-formula-button { width:32px; height:32px; padding:0; border-radius:8px; color:var(--el-text-color-regular); border-color:var(--el-border-color); background:var(--el-bg-color); }
.salary-dialog .el-dialog__header { display:flex; align-items:center; min-height:56px; padding:16px 24px; border-bottom:1px solid var(--el-border-color-lighter); }
.salary-dialog .el-dialog__headerbtn { top:0; height:56px; }
.salary-dialog .el-dialog__body { padding:18px 24px; color:var(--el-text-color-primary); }
.salary-dialog h3 { margin:0 0 14px; color:var(--el-text-color-primary); font-size:16px; }
.salary-top-row { display:flex; align-items:center; justify-content:space-between; gap:12px; margin-bottom:8px; padding:12px 16px; border:1px solid var(--el-border-color-lighter); border-radius:10px; background:var(--el-fill-color-light); }
.salary-top-person { display:flex; align-items:center; gap:10px; min-width:0; }
.salary-top-avatar { color:var(--el-text-color-primary); background:var(--el-fill-color); font-weight:700; }
.salary-date-range { width:320px !important; }
.salary-top-person strong { overflow:hidden; color:var(--el-text-color-primary); text-overflow:ellipsis; white-space:nowrap; }
.salary-place { display:inline-flex; align-items:center; justify-content:center; width:28px; height:28px; border-radius:50%; color:var(--el-text-color-primary); background:var(--el-fill-color); font-weight:700; }
.salary-place--1 { color:var(--el-color-warning); background:var(--el-color-warning-light-9); }
.salary-place--2 { color:var(--el-text-color-regular); background:var(--el-fill-color); }
.salary-place--3 { color:var(--el-color-danger); background:var(--el-color-danger-light-9); }
.salary-top-value { flex:0 0 auto; color:var(--el-text-color-primary); font-variant-numeric:tabular-nums; }

</style>

<script>

    import { downloadReport, salaryReportSheets } from '@/utils/excelReports'
    import { ElMessage } from 'element-plus'
    import dayjs from 'dayjs'
    import axios from 'axios'
    import SalaryFinanceDialog from '../components/SalaryFinanceDialog.vue'
    import 'dayjs/locale/ru'

    dayjs.locale('ru')

    import { ArrowRight, ArrowDown, Document, TrophyBase } from '@element-plus/icons-vue'

    export default {
        data() {
            return {
                salaryTableData: [],
                isLoading: false,
                isExporting: false,
                loadedPeriod: null,
                requestId: 0,
                financeRulesVisible: false,
                financeRulesUser: null,
                gte: dayjs(new Date).format('YYYY-MM-DD'),
                lte: dayjs(new Date).format('YYYY-MM-DD'),
                userObject: null,
                userRole: null,
                showFullUserCol: true,
                isMobile: false,
                userColumnWidth: 250,
                leadorubsTop: null,
                monthToBestLidorub: null,
                modalWithBestLidorub: false,
                modalToShowLeads: false,
                leadsToRequireShow: [],
                leadorubToShowModal: null,
                totalSalaryNewToLeads: 0,
                activePeriod: 'today',
                apiBase: null
            }
        },
        components: {
            SalaryFinanceDialog,
            Document,
            TrophyBase,
            ArrowRight,
            ArrowDown,
        },
        computed: {
            dateRange: {
                get() { return [this.gte, this.lte] },
                set(value) {
                    this.gte = value?.[0] || ''
                    this.lte = value?.[1] || ''
                }
            },
            topDialogTitle() {
                const month = this.monthToBestLidorub || ''
                return `Топ лидорубов${month ? ` · ${month.charAt(0).toLocaleUpperCase('ru-RU')}${month.slice(1)}` : ''}`
            },
            canExport() {
                return this.userRole === 'admin' && !this.isLoading && this.loadedPeriod?.gte === this.gte && this.loadedPeriod?.lte === this.lte && this.salaryTableData.some(user => user.email !== 'total@total.com')
            }
        },
        watch: {
            dateRange(value) {
                if (value?.[0] && value?.[1] && value[0] <= value[1]) this.getSalaryData()
            }
        },
        methods: {
            salaryRowClass({ row }) {
                return row.email === 'total@total.com' ? 'salary-total-row' : ''
            },
            formatMoney(value) {
                return `${new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 }).format(Number(value) || 0)} ₽`
            },
            salaryAvatarClass(name) {
                const palettes = ['salary-avatar--primary', 'salary-avatar--success', 'salary-avatar--warning', 'salary-avatar--info']
                const hash = [...(name || '?')].reduce((sum, char) => sum + char.charCodeAt(0), 0)
                return palettes[hash % palettes.length]
            },
            handleSalaryRowClick(row) {
                if (this.userRole === 'admin' && row.email !== 'total@total.com') this.openFinanceRules(row)
            },
            getInitials(name) {
                return (name || '?').trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase()
            },
            async exportExcel() {
                if (!this.canExport || this.isExporting) return
                this.isExporting = true
                try {
                    await downloadReport(salaryReportSheets(this.salaryTableData), this.loadedPeriod, 'Расчёт_чистой')
                } catch {
                    ElMessage.error('Не удалось создать Excel-отчёт. Попробуйте ещё раз.')
                } finally {
                    this.isExporting = false
                }
            },
            openFinanceRules(row) {
                if (this.userRole !== 'admin') return
                this.financeRulesUser = row
                this.financeRulesVisible = true
            },
            getRoleName(row) {
                if (row.role === 'leadorub') {
                    return { name: 'L', type: 'primary' }
                } else if (row.role === 'holdorub') {
                    return { name: 'H', type: 'success' }
                } else {
                    return { name: 'total', type: 'warning' }
                }
            },
            async getSalaryData() {
                const period = { gte: this.gte, lte: this.lte }
                if (!period.gte || !period.lte || period.gte > period.lte) {
                    ElMessage.error('Укажите корректный период')
                    return
                }
                const requestId = ++this.requestId
                this.isLoading = true
                this.loadedPeriod = null
                try {
                    const response = await this.$store.dispatch('getDataList', {
                        col: 'api/salary/get',
                        params: period
                    })
                    if (requestId !== this.requestId) return
                    this.salaryTableData = response.data
                    this.loadedPeriod = period
                    await this.getBestLidorub()
                } catch {
                    if (requestId === this.requestId) ElMessage.error('Не удалось загрузить зарплатный расчёт')
                } finally {
                    if (requestId === this.requestId) this.isLoading = false
                }
            },
            showLeadsByUser(user) {
                this.modalToShowLeads = true
                this.leadsToRequireShow = user.targetLeadsArray
                this.leadorubToShowModal = user.name

                this.totalSalaryNewToLeads = user.targetLeadsArray.reduce((total, current) => {
                    return total += current.realSalaryToLead
                }, 0)
            },
            async getBestLidorub() {
                try {
                    const response = await this.$store.dispatch('getDataList', {
                        col: 'api/salary/bestLidorub',
                        params: {
                            date: dayjs(this.gte).format('YYYY-MM-DD')
                        }
                    })

                    this.leadorubsTop = response.data
                    this.monthToBestLidorub = dayjs(response.monthToBest).format('MMMM')

                } catch (e) {
                    console.log(e.message)
                }
            },
            toggleWidthColumn() {
                this.showFullUserCol =! this.showFullUserCol

                if (this.isMobile === false) {
                    this.userColumnWidth = 150
                } else if (this.isMobile === true) {
                    this.userColumnWidth = this.showFullUserCol ? 150 : 100
                }

            },
            async easyGetSalary(dayMode) {
                this.activePeriod = dayMode

                if (dayMode === 'today') {
                    this.gte = dayjs(new Date).format('YYYY-MM-DD')
                    this.lte = dayjs(new Date).format('YYYY-MM-DD')
                } else if (dayMode === 'yesterday') {
                    this.gte = dayjs(new Date).subtract(1, 'day').format('YYYY-MM-DD')
                    this.lte = dayjs(new Date).subtract(1, 'day').format('YYYY-MM-DD')
                } else if (dayMode === 'week') {
                    this.gte = dayjs(new Date).startOf('week').format('YYYY-MM-DD')
                    this.lte = dayjs(new Date).endOf('week').format('YYYY-MM-DD')
                } else if (dayMode === 'prevWeek') {
                    this.gte = dayjs(new Date).subtract(1, 'week').startOf('week').format('YYYY-MM-DD')
                    this.lte = dayjs(new Date).subtract(1, 'week').endOf('week').format('YYYY-MM-DD')
                } else if (dayMode === 'month') {
                    this.gte = dayjs(new Date).startOf('month').format('YYYY-MM-DD')
                    this.lte = dayjs(new Date).endOf('month').format('YYYY-MM-DD')
                } else if (dayMode === 'prevMonth') {
                    this.gte = dayjs(new Date).subtract(1, 'month').startOf('month').format('YYYY-MM-DD')
                    this.lte = dayjs(new Date).subtract(1, 'month').endOf('month').format('YYYY-MM-DD')
                }

            },
            async getUserStats() {
                this.userObject = this.$store.getters['getUserObject']
                this.userRole = this.userObject?.rankName ?? null
            },
            openModalWithBest() {
                this.modalWithBestLidorub = true
            },  
        },
        async beforeMount() {

            this.isMobile = window.innerWidth > 480 ? false : true

            this.apiBase = this.$store.getters['getApiBaseURL']

            await this.getSalaryData()
            await this.getUserStats()
        }
    }

</script>

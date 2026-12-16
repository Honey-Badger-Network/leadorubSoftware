<template>
    <PageHeader
        eyebrow="Финансы команды"
        title="Зарплатная"
        description="Расчёт выплат, бонусов и эффективности сотрудников за выбранный период."
    >
        <template #actions>
            <el-button v-if="userRole === 'admin'" type="primary" :loading="isExporting" :disabled="!canExport" @click="exportExcel">Скачать в Excel</el-button>
        </template>
    </PageHeader>


    <PagePanel
        eyebrow="Период"
        title="Параметры расчёта"
        description="Выберите даты вручную или воспользуйтесь быстрым периодом."
    >
    <el-form class="page-filter-panel" inline>
        <el-form-item label="Начало">
          <!-- <el-date-picker v-model="gte" type="date" style="width: 200px"/> -->
            <el-input v-model="gte" type="date" style="width: 200px"/>
        </el-form-item>
        <el-form-item label="Конец">
          <!-- <el-date-picker v-model="lte" type="date" style="width: 200px"/> -->
          <el-input v-model="lte" type="date" style="width: 200px"/>
        </el-form-item>
        <el-form-item>
            <el-button type="success" plain @click="getSalaryData">Применить</el-button>
        </el-form-item>
    </el-form>

    <div class="page-action-panel">
        <!-- easy buttons -->
        <el-button @click="easyGetSalary('today')">сегодня</el-button>
        <el-button @click="easyGetSalary('yesterday')">вчера</el-button>
        <el-button @click="easyGetSalary('week')">неделя</el-button>
        <el-button @click="easyGetSalary('prevWeek')">прошлая неделя</el-button>
        <el-button @click="easyGetSalary('month')">месяц</el-button>
        <el-button @click="easyGetSalary('prevMonth')">прошлый месяц</el-button>

        <el-button v-if="userRole === 'admin' && leadorubsTop" @click="openModalWithBest">Лучший лидоруб</el-button>
    </div>

    <div v-if="userRank === 'admin'" class="page-action-row">
        <el-button type="primary" plain @click="isShowClearCalculation = true">Проверить чистую</el-button>
    </div>
    </PagePanel>

    <PagePanel
        eyebrow="Начисления"
        title="Расчёт по сотрудникам"
        description="Звонки, лиды, конверсии, бонусы и итоговые выплаты."
    >
    <el-table :data="salaryTableData" style="width: 100%">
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
                    <img v-if="row.avatar" class="user-avatar" :src="`${apiBase}public/avatars/${row.avatar}`">
                    <el-icon v-if="!row.avatar" class="user-icon">
                        <User class="icon-self" />
                    </el-icon>
                    <span class="header-ellipsis">{{ row.name }}</span>
                </div>
            </template>
        </el-table-column>
        <!-- <el-table-column prop="email" label="Логин"></el-table-column> -->
        <el-table-column :width="100" prop="countCalls" label="Звонки"></el-table-column>
        <el-table-column :width="100" prop="countLeads" label="Лиды"></el-table-column>
        <el-table-column :width="100" prop="countTargets" label="Целевые"></el-table-column>
        <el-table-column :width="100" prop="countHolds" label="Холды"></el-table-column>

        <el-table-column :width="100" prop="countHolds" label="CTR">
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

        <el-table-column :width="100" prop="salaryToLeads" label="ЗП за лиды"></el-table-column>

        <el-table-column :width="100" v-if="userRole === 'admin'" prop="sumHold" label="Сумма холдов"></el-table-column>
        <el-table-column :width="100" prop="salary" label="Зарплата"></el-table-column>
        <!-- TODO вместо scriptBonus потом отрендерить bonusTenPercents он будет 0 или реал значение если lte ставится на последний день месяца -->
        <!-- TODO это значение поставить перед новой мотивацией -->
        <el-table-column :width="100" prop="scriptBonus" label="Бонус"></el-table-column>
        <el-table-column :width="100" prop="salary + scriptBonus" label="Итого ЗП">
            <template #default="{ row }">
                <el-text tag="b">{{ row.salary + row.scriptBonus }}</el-text>
            </template>
        </el-table-column>
        <el-table-column v-if="userRole === 'admin'" label="Чистая" :width="100">
            <template #default="{ row }">
                <el-text tag="b" :type="row.financeClear >= 0 ? 'success' : 'danger'">{{ new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 }).format(row.financeClear || 0) }}</el-text>
            </template>
        </el-table-column>
        <!-- <el-table-column v-if="userRole === 'admin'" label="Старая чистая" :width="120">
            <template #default="{ row }">
                <el-text tag="b" :type="row.clear >= 0 ? 'success' : 'danger'">{{ new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 }).format(row.clear || 0) }}</el-text>
            </template>
        </el-table-column> -->
        <el-table-column v-if="userRole === 'admin'" label="Правила расчёта" :width="140" align="center">
            <template #default="{ row }">
                <el-tooltip v-if="row.email !== 'total@total.com'" content="Как рассчитывается новая чистая" placement="top">
                    <el-button circle type="warning" aria-label="Правила расчёта новой чистой" @click="openFinanceRules(row)">
                        <el-icon><InfoFilled /></el-icon>
                    </el-button>
                </el-tooltip>
            </template>
        </el-table-column>
    </el-table>
    </PagePanel>


    <SalaryFinanceDialog v-if="userRole === 'admin'" v-model="financeRulesVisible" :user="financeRulesUser" />

    <el-dialog title="Топ лидорубов" v-model="modalWithBestLidorub" width="500px">
        <h3>Топ лидорубов за месяц <span>{{ monthToBestLidorub }}</span></h3>
        <div v-for="(user, idx) in leadorubsTop" style="display: flex; align-items: center; border-bottom: solid 1px black;">
            <h3 :style="{ 'color': user.color }">{{ idx + 1 }} место</h3>
            <p style="margin-left: 20px;">{{ user.name }} - {{ user.clear }}</p>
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
    color: #059669;
}

.salary-negative {
    color: #dc2626;
}

</style>

<script>

    import { downloadReport, salaryReportSheets } from '@/utils/excelReports'
    import { ElMessage } from 'element-plus'
    import dayjs from 'dayjs'
  import { restrictedUsers } from '../config/restrictedUsers.js'
    import axios from 'axios'
    import SalaryFinanceDialog from '../components/SalaryFinanceDialog.vue'
    import 'dayjs/locale/ru'

    dayjs.locale('ru')

    import { ArrowRight, ArrowDown, User, InfoFilled } from '@element-plus/icons-vue'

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
                apiBase: null
            }
        },
        components: {
            SalaryFinanceDialog,
            InfoFilled,
            ArrowRight,
            ArrowDown,
            User
        },
        computed: {
            canExport() {
                return this.userRole === 'admin' && !this.isLoading && this.loadedPeriod?.gte === this.gte && this.loadedPeriod?.lte === this.lte && this.salaryTableData.some(user => user.email !== 'total@total.com')
            }
        },
        methods: {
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
                    const currentUser = this.$store.getters['getUserObject']
                    this.salaryTableData = currentUser?.rankName === 'admin'
                        ? response.data
                        : response.data.filter(user => !restrictedUsers.includes(user.name) || currentUser?.name === user.name)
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

                await this.getSalaryData()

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

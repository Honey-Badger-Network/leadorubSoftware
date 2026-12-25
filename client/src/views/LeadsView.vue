<template>
    <div>
      <PageHeader
        eyebrow="База данных"
        title="Лиды"
        class="leads-page-header"
      >
        <template #actions v-if="rankName === 'admin'">
          <el-button class="leads-primary" @click="isShowModalCreateLead = true"><el-icon><Plus /></el-icon><span>Создать лид</span></el-button>
          <el-button class="leads-export" @click="downloadLeads"><el-icon><Download /></el-icon><span>Выгрузить</span></el-button>
        </template>
      </PageHeader>

      <PagePanel compact class="leads-filter-panel">
        <div class="filter-toolbar">
          <el-input v-model="phoneSearch" clearable placeholder="Поиск по телефону или имени" class="lead-search"><template #prefix><el-icon><Search /></el-icon></template></el-input>
          <div class="period-chips">
            <el-button :class="{ 'period-active': activePeriod === 'today' }" @click="setPeriod('today')">Сегодня</el-button>
            <el-button :class="{ 'period-active': activePeriod === 'yesterday' }" @click="setPeriod('yesterday')">Вчера</el-button>
            <el-button :class="{ 'period-active': activePeriod === 'week' }" @click="setPeriod('week')">Неделя</el-button>
            <el-button :class="{ 'period-active': activePeriod === 'month' }" @click="setPeriod('month')">Текущий месяц</el-button>
          </div>
        </div>
        <div class="form-filter">
        <el-date-picker v-model="dateRange" type="daterange" range-separator="—" start-placeholder="С даты" end-placeholder="По дату" format="DD.MM.YYYY" value-format="YYYY-MM-DD" class="date-range-filter" />

        <el-select v-if="activeTab !== 'another'" v-model="selectedStatuses" multiple collapse-tags collapse-tags-tooltip :max-collapse-tags="1" placeholder="Статус">
          <el-option v-for="status in statusesArray" :label="statusLabel(status)" :value="status" :key="status"></el-option>
        </el-select>

        <!-- <el-select v-if="activeTab === 'leads'" style="margin-top:10px" v-model="selectedUsers" multiple placeholder="Выбрать юзера">
          <el-option v-for="user in usersArray" :label="user.name" :value="user.name" :key="user._id"></el-option>
        </el-select> -->

        <FormItemSelect v-if="activeTab !== 'another' && usersArray.length > 0" v-model="selectedUsers" labelKey="name" valueKey="name" :multipleMode="true" placeholder="Лидорубы" :options="usersArray" />

        <el-select v-if="activeTab !== 'another'" v-model="filterOkk" placeholder="Статус ОКК">
          <!-- <el-option label="все" value="all"></el-option> -->
          <el-option label="Целевые" :value="true"></el-option>
          <el-option label="Нецелевые" :value="false"></el-option>
        </el-select>

        <el-select v-if="activeTab !== 'another'" v-model="filterUnique" placeholder="Уникальность">
          <!-- <el-option label="все" value="all"></el-option> -->
          <el-option label="уникальные" :value="true"></el-option>
          <el-option label="повторные" :value="false"></el-option>
        </el-select>


        <div class="filter-actions">
          <el-button class="leads-primary" @click="fetchLeads()">Применить</el-button>
          <el-tooltip content="Сбросить фильтры"><el-button v-if="hasActiveFilters" circle aria-label="Сбросить фильтры" @click="resetFilters"><el-icon><Close /></el-icon></el-button></el-tooltip>
        </div>
        </div>
      </PagePanel>
  
      <!-- Вкладки для выбора таблицы -->
      <PagePanel
        title="Список лидов"
        class="leads-results-panel"
      >
      <el-tabs v-model="activeTab" type="border-card" @tab-click="handleTabClick">
        <el-tab-pane label="Системные лиды" name="leads">
          <div class="table-data">
            <el-table :data="currentData" class="leads-table" style="width: 100%">
              <el-table-column fixed="left" min-width="190" label="Лид / Контакт">
                <template #default="{ row }">
                  <div class="lead-cell"><strong>{{ renderPhoneNumber(row.phone) }}</strong><span>{{ row.date }}</span></div>
                </template>
              </el-table-column>
              <el-table-column min-width="190" label="Лидоруб и база">
                <template #default="{ row }">
                  <div class="lead-cell"><strong>{{ row.userName || '—' }}</strong><span>{{ row.leadProject || 'Без базы' }}</span></div>
                </template>
              </el-table-column>
              <el-table-column :width="110" prop="statusOKK" label="Статус ОКК">
                <template #default="{ row }">
                  <el-tag :type="row.statusOKK ? 'success' : 'danger'" round>
                    {{ row.statusOKK ? 'Целевой' : 'Нецелевой' }}
                  </el-tag>
                </template>
              </el-table-column>
              <el-table-column :width="200" prop="commentOKK" label="Комментарий">
                <template #default="{ row }">
                  <span v-if="row.commentOKK && row.commentOKK.length <= 50">{{ row.commentOKK }}</span>
                  <el-button v-else-if="row.commentOKK" link type="primary" @click="openComment(row.commentOKK)">
                    <el-icon><ChatDotRound /></el-icon>
                    Показать
                  </el-button>
                  <el-text v-else type="info">Нет комментария</el-text>
                </template>
              </el-table-column>
              <el-table-column :width="160" prop="selfLeadName" label="Сам перевел" />

              <!-- новые свойства рендерю в таблицу -->
              <el-table-column min-width="170" prop="isUniquePhone" label="Уникальность">
                <template #default="{ row }">
                  <div class="lead-cell">
                    <el-tag v-if="row.isUniquePhone" class="uniqueness-tag uniqueness-tag--unique" effect="plain" round>Уникальный</el-tag>
                    <el-tooltip v-else :content="`Дата последнего звонка: ${formatLastPhoneCall(row.lastPhoneCalled)}`" placement="top">
                      <el-tag class="uniqueness-tag uniqueness-tag--repeat" effect="plain" round>Повтор</el-tag>
                    </el-tooltip>
                    <span v-if="row.uniqueState">{{ row.uniqueState }}</span>
                  </div>
                </template>
              </el-table-column>
              <el-table-column min-width="180" label="Брокер и цена">
                <template #default="{ row }"><div class="lead-cell"><strong>{{ row.broker || '—' }}</strong><span>Сумма офферов: {{ getOffersTotal(row) }} ₽</span></div></template>
              </el-table-column>
              <el-table-column v-if="rankName === 'admin'" :width="130" prop="price" label="Цена лида">
                <template #default="{ row }">{{ Number(row.leadSalaryPrice).toLocaleString('ru-RU') }} ₽</template>
              </el-table-column>
              <el-table-column :width="250" prop="residenceStatus" label="Статус">
                <template #default="{ row }">
                  <el-tag :type="getTypeOfBadge(row.residenceStatus)" effect="dark">
                    {{ statusLabel(row.residenceStatus) }}
                  </el-tag>
                </template>
              </el-table-column>
              <el-table-column :width="160" v-if="rankName === 'admin'" prop="countHold" label="Кол-во холдов">
                <template #default="{ row }">
                    <div style="display: flex; align-items: center">
                      <p>{{ row.countHold }}</p>
                      <el-button v-if="row.offersList.length > 0" @click="openInfoModalLead(row)" circle style="margin-left: 10px">
                        <el-icon>
                          <Plus/>
                        </el-icon>
                      </el-button>

                      <!-- если лид не был переводим можно добавить к нему оферы с статусами -->
                      <el-button v-if="row.offersList.length === 0" @click="openInfoModalLead(row)" circle type="danger" plain style="margin-left: 10px">
                        <el-icon>
                          <Plus/>
                        </el-icon>
                      </el-button>

                    </div>
                </template>
              </el-table-column>
            </el-table>
  
            <Pagination :tableData="leadsTableData" :rowsInPage="rowsInPage" @page-change="handlePageChange"></Pagination>
          </div>
        </el-tab-pane>

        <el-tab-pane label="Лиды после сверки" name="afterSync">
          <div class="table-data">
            <el-table :data="currentData" class="leads-table" style="width: 100%">
              <el-table-column label="Лид / Контакт" min-width="190"><template #default="{ row }"><div class="lead-cell"><strong>{{ renderPhoneNumber(row.phone) }}</strong><span>{{ row.date }}</span></div></template></el-table-column>
              <el-table-column label="Лидоруб и база" min-width="190"><template #default="{ row }"><div class="lead-cell"><strong>{{ row.userName || '—' }}</strong><span>{{ row.leadProject || 'Без базы' }}</span></div></template></el-table-column>
              <el-table-column label="Брокер и цена" min-width="180"><template #default="{ row }"><div class="lead-cell"><strong>{{ row.broker || '—' }}</strong><span>Сумма офферов: {{ getOffersTotal(row) }} ₽</span></div></template></el-table-column>
              <el-table-column label="Статус" width="200"><template #default="{ row }"><el-tag :type="getTypeOfBadge(row.residenceStatus)" effect="dark">{{ statusLabel(row.residenceStatus) }}</el-tag></template></el-table-column>
              <el-table-column v-if="rankName === 'admin'" label="Кол-во холдов" prop="countHold" width="140" />
              <el-table-column v-if="rankName === 'admin'" label="Действия" width="150" fixed="right">
                <template #default="{ row }">
                  <el-button size="small" @click="openInfoModalLead(row)"><el-icon><Edit /></el-icon> Оферы / лидоруб</el-button>
                </template>
              </el-table-column>
            </el-table>
            <Pagination :tableData="searchedLeads" :rowsInPage="rowsInPage" @page-change="handlePageChange" />
          </div>
        </el-tab-pane>
  
        <el-tab-pane disabled label="Ручные лиды" name="another">
            <p style="margin-top: 10px; marign-bottom: 10px">посмотреть те лиды которые создали вручную и удалить дубли или тестовые</p>
            <el-table :data="handCurrentLeads" style="width: 100%">
                <el-table-column prop="date" label="Дата"></el-table-column>
                <el-table-column prop="phone" label="Телефон"></el-table-column>
                <el-table-column prop="userName" label="Имя"></el-table-column>
                <el-table-column prop="broker" label="Брокер"></el-table-column>
                <el-table-column prop="countHold" label="Кол-во холдов"></el-table-column>
                <el-table-column v-if="rankName === 'admin'" prop="price" label="Цена"></el-table-column>
                <el-table-column prop="residenceStatus" label="статус">
                  <template #default="{ row }">
                    <el-badge :value="statusLabel(row.residenceStatus)" :type="getTypeOfBadge(row.residenceStatus)"></el-badge>
                  </template>
                </el-table-column>
                <el-table-column prop="selfLeadName" label="сам перевел"></el-table-column>
                <el-table-column prop="statusOKK" label="ОКК"></el-table-column>
                <el-table-column label="Действие">
                  <template #default="{ row }">
                    <el-button type="danger" plain @click="deleteLead(row)">
                      <el-icon>
                        <Delete />
                      </el-icon>
                      <span style="margin-left: 5px">Удалить</span>
                    </el-button>
                  </template>
                </el-table-column>
              </el-table>
        </el-tab-pane>
      </el-tabs>
      </PagePanel>
    </div>

    <el-dialog title="Информация о системном лиде" v-model="isShowModalLeadInfo" width="760px" class="lead-info-dialog">
      <el-form v-if="isShowLeadObjectToModal?.createdAfterSync" label-position="top" class="offer-card-form after-sync-lead-editor">
        <div class="offer-edit-fields">
          <el-form-item label="Дата лида"><el-date-picker v-model="isShowLeadObjectToModal.date" type="date" value-format="YYYY-MM-DD" format="DD.MM.YYYY" /></el-form-item>
          <el-form-item label="Лидоруб"><el-select v-model="isShowLeadObjectToModal.userName" filterable placeholder="Выберите лидоруб"><el-option v-for="user in usersArray" :key="user._id" :label="user.name" :value="user.name" /></el-select></el-form-item>
          <el-form-item label="Брокер"><el-select v-model="isShowLeadObjectToModal.broker" filterable allow-create><el-option v-for="broker in brokersList" :key="broker.name" :label="broker.name" :value="broker.name" /></el-select></el-form-item>
          <el-form-item label="Количество холдов"><el-input-number v-model="isShowLeadObjectToModal.countHold" :min="0" :precision="0" /></el-form-item>
        </div>
      </el-form>
      <div class="offer-summary"><strong>С этого лида было переведено:</strong><strong>Итого: {{ totalOfferPrice.toLocaleString('ru-RU') }} ₽</strong></div>
      <div v-if="!leadUpdatedLoading" class="offers-editor">
        <el-card v-for="(item, index) in isShowLeadObjectToModal.offersList" :key="index" class="offer-edit-card" shadow="never">
          <template v-if="isOfferEditing(index) && !isShowLeadObjectToModal.createdAfterSync">
            <el-form label-position="top" class="offer-card-form">
              <div class="offer-edit-head">
                <el-form-item label="Оффер"><el-input v-model="item.offerName" placeholder="Название оффера" /></el-form-item>
                <div class="offer-card-actions">
                  <el-tooltip content="Готово"><el-button circle aria-label="Завершить редактирование" @click="toggleOfferEditing(index)"><el-icon><Check /></el-icon></el-button></el-tooltip>
                  <el-tooltip content="Удалить оффер"><el-button circle class="offer-delete" aria-label="Удалить оффер" @click="removeOffer(index)"><el-icon><Delete /></el-icon></el-button></el-tooltip>
                </div>
              </div>
              <div class="offer-edit-fields">
                <el-form-item label="Цена"><el-input v-model="item.price" type="number" /></el-form-item>
                <el-form-item label="Брокер"><el-select v-model="item.broker"><el-option v-for="broker in brokersList" :key="broker.name" :label="broker.name" :value="broker.name" /></el-select></el-form-item>
                <el-form-item label="Статус резиденции"><el-select v-model="item.status"><el-option v-for="status in statusesArray" :key="status" :label="statusLabel(status)" :value="status" /></el-select></el-form-item>
              </div>
            </el-form>
          </template>
          <template v-else>
            <div class="offer-read-top"><strong>{{ item.offerName || 'Без названия' }}</strong><div class="offer-read-actions"><el-input v-if="isShowLeadObjectToModal.createdAfterSync" v-model="item.price" type="number" aria-label="Цена офера" style="width:130px" /><strong v-else>{{ Number(item.price || 0).toLocaleString('ru-RU') }} ₽</strong><el-button v-if="rankName === 'admin' && !isShowLeadObjectToModal.createdAfterSync" circle class="offer-edit-button" aria-label="Редактировать оффер" title="Редактировать" @click="toggleOfferEditing(index)"><el-icon><Edit /></el-icon></el-button><el-button v-if="rankName === 'admin' && !isShowLeadObjectToModal.createdAfterSync" circle class="offer-delete" aria-label="Удалить оффер" title="Удалить" @click="removeOffer(index)"><el-icon><Delete /></el-icon></el-button></div></div>
            <div class="offer-read-meta"><span>Брокер: {{ item.broker || '—' }}</span><span>Статус резиденции: <el-tag size="small" :type="getOfferStatus(item.status).type">{{ getOfferStatus(item.status).label }}</el-tag></span></div>
          </template>
        </el-card>
      </div>
      <el-skeleton v-else :rows="4" />
      <template #footer><div class="offer-dialog-footer">
        <el-button v-if="rankName === 'admin'" class="leads-export" :loading="leadUpdatedLoading" @click="addNewOfferObject"><el-icon><Plus /></el-icon><span>Добавить оффер</span></el-button>
        <div class="offer-footer-right"><el-button v-if="rankName === 'admin'" @click="isShowModalLeadInfo = false">Отмена</el-button><el-button v-else @click="isShowModalLeadInfo = false">Закрыть</el-button><el-button v-if="rankName === 'admin'" class="leads-primary" :loading="leadUpdatedLoading" @click="saveChangesLeadOffers">Сохранить</el-button></div>
      </div></template>
    </el-dialog>


    <el-dialog title="Создание системного лида" v-model="isShowModalCreateLead" width="620px">
      <el-form :model="newLeadsObject" label-position="top" class="create-lead-form">
        <div class="lead-form-grid">
        <el-form-item label="Дата" prop="date">
          <el-input v-model="newLeadsObject.date" type="date"></el-input>
        </el-form-item>
        <el-form-item label="Время" prop="time">
          <el-input v-model="newLeadsObject.time" type="time"></el-input>
        </el-form-item>
        <el-form-item label="Брокер" prop="broker">
          <!-- <el-input v-model="newLeadsObject.broker"></el-input> -->
          <FormItemSelect v-if="brokersList.length > 0" v-model="newLeadsObject.broker" labelKey="name" valueKey="name" :options="brokersList" />
        </el-form-item>
        <el-form-item label="Цена офера" prop="price">
          <el-input v-model="newLeadsObject.price" type="number"></el-input>
        </el-form-item>
        <el-form-item label="Телефон" prop="phone">
          <el-input v-model="newLeadsObject.phone"></el-input>
        </el-form-item>
        <el-form-item label="Статус ОКК" prop="statusOKK">
          <el-select v-model="newLeadsObject.statusOKK">
            <el-option :value="true" :label="'Целевой'" />
            <el-option :value="false" :label="'Нецелевой'" />
          </el-select>
        </el-form-item>
        <el-form-item label="сам перевел ?" prop="selfLead">
          <el-select v-model="newLeadsObject.selfLead">
            <!-- <el-option :value="true" :label="'Сам'" />
            <el-option :value="false" :label="'На брокера'" /> -->
            <el-option v-for="item in selfLeadsOptions" :label="item" :value="item" />
          </el-select>
        </el-form-item>
        <el-form-item label="резиденция" prop="residenceStatus">
          <el-select v-model="newLeadsObject.residenceStatus" placeholder="Выбрать статус">
            <el-option v-for="status in statusesArray" :label="statusLabel(status)" :value="status" :key="status"></el-option>
          </el-select>
        </el-form-item>
        <el-form-item label="Кол-во холдов" prop="countHold">
          <el-input v-model="newLeadsObject.countHold"></el-input>
        </el-form-item>
        <el-form-item label="Лидоруб" prop="UserName">
          <FormItemSelect v-if="usersList.length > 0" v-model="newLeadsObject.userName" :options="usersList" />
        </el-form-item>
        </div>
      </el-form>
      <template #footer><div class="lead-dialog-footer">
        <el-button @click="isShowModalCreateLead = false">Отмена</el-button>
        <el-button class="leads-primary" @click="createHandSytemLead">Сохранить</el-button>
      </div></template>
    </el-dialog>

    <el-dialog v-model="isCommentDialogVisible" title="Комментарий ОКК" width="min(560px, 94vw)">
      <el-text style="white-space: pre-wrap; line-height: 1.6">{{ selectedComment }}</el-text>
    </el-dialog>

</template>
  

<style>
  :root { --lead-unique-badge-bg:#dcfce7; --lead-repeat-badge-bg:#fef3c7; }
  html.dark { --lead-unique-badge-bg:#245438; --lead-repeat-badge-bg:#594017; }
  .leads-page-header { margin-bottom:12px !important; padding-top:14px !important; padding-bottom:14px !important; }
  .leads-page-header h1 { margin-bottom:0 !important; }
  .leads-page-header p { display:none; }
  .leads-filter-panel { margin-bottom:16px !important; padding:16px 20px !important; }
  .leads-filter-panel .page-panel__header { display:none; }
  .filter-toolbar { display:flex; align-items:center; gap:16px; margin-bottom:12px; }
  .lead-search { width:280px; flex:0 0 280px; }
  .period-chips { display:flex; flex-wrap:wrap; gap:6px; }
  .period-chips .el-button { height:38px; border-radius:8px; border:1px solid var(--el-border-color); padding:0 12px; margin:0; color:var(--el-text-color-regular); background:var(--el-bg-color); }
  .period-chips .el-button.period-active { color:var(--el-text-color-primary); border-color:var(--el-text-color-primary); background:var(--el-fill-color-light); }

.custom {
    width: 80px;
    text-align: center;
    font-size: 14px;
    text-align: center;
    color: white;
    border-radius: 30px;
    padding-top: 3px;
    padding-bottom: 3px;
    margin-left: -10px;
}

</style>

<script>
import { leadStatusLabel as statusLabel } from '@/utils/leadStatuses'
  import dayjs from 'dayjs'
  import axios from 'axios'
  import Pagination from '../components/Pagination.vue'

  import FormItemSelect from '../components/FormItemSelect.vue'
  import { ElMessage } from 'element-plus';
  import { Plus, Delete, ChatDotRound, Download, Search, Close, Edit, Check } from '@element-plus/icons-vue'


  const statusesObject = {
    'hold': {
      label: statusLabel('hold'),
      type: 'success'
    },
    'confirmed': {
      label: statusLabel('confirmed'),
      type: 'warning'
    },
    'refused': {
      label: statusLabel('refused'),
      type: 'danger'
    },
    'invalid': {
      label: statusLabel('invalid'),
      type: 'danger'
    },
    'breaked': {
      label: statusLabel('breaked'),
      type: 'primary'
    },
    'created': {
      label: statusLabel('created'),
      type: 'info'
    }
  }

  
  export default {
    data() {
      return {
        activeTab: 'leads', // активная вкладка
        gte: dayjs(new Date()).format('YYYY-MM-DD'),
        lte: dayjs(new Date()).format('YYYY-MM-DD'),
        leadsTableData: [],
        usersTransfersData: [],
        currentData: [],
        rowsInPage: 25,
        statusesArray: ['hold', 'confirmed', 'refused', 'invalid', 'breaked', 'created'],
        usersArray: [],
        selectedStatuses: null,
        selectedUsers: null,

        // TODO: тут потом тоже разбит ьв 1 обхект filters все для фильтра selected и тд
        filterOkk: null,
        filterUnique: null,
        phoneSearch: '',
        activePeriod: 'today',

        isShowModalCreateLead: false,
        isShowModalLeadInfo: false,
        isCommentDialogVisible: false,
        selectedComment: '',
        newLeadsObject: {
          date: dayjs().format('YYYY-MM-DD'),
          time: dayjs().format('HH:mm:ss'),
          broker: 'Володя Банкир',
          price: 0,
          phone: '',
          audioArray: [],
          residenceStatus: 'created',
          statusOKK: false,
          selfLead: false,
          userName: '',
          countHold: 0,
        },
        isShowLeadObjectToModal: null,
        usersList: [],
        userObject: null,
        rankName: null,
        selfLeadsOptions: ['На застройщика', 'На брокера', 'Ручной'],
        isLeadOffersEdit: false,
        editingOfferIndexes: [],
        leadUpdatedLoading: false
      }
    },
    components: {
      Pagination,
      FormItemSelect,
      Plus,
      Delete,
      ChatDotRound
      ,Download,
      Search,
      Close,
      Edit,
      Check
    },
    computed: {
      searchedLeads() {
        const query = this.phoneSearch.trim().toLowerCase()
        const selected = this.leadsTableData.filter(lead => this.activeTab === 'afterSync' ? lead.createdAfterSync : !lead.createdAfterSync)
        return query ? selected.filter(lead => `${lead.phone || ''} ${lead.userName || ''}`.toLowerCase().includes(query)) : selected
      },
      hasActiveFilters() {
        return !!this.phoneSearch || !!this.selectedStatuses?.length || !!this.selectedUsers?.length || this.filterOkk !== null || this.filterUnique !== null || this.gte !== dayjs().format('YYYY-MM-DD') || this.lte !== dayjs().format('YYYY-MM-DD')
      },
      dateRange: {
        get() { return [this.gte, this.lte] },
        set(value) {
          this.gte = value?.[0] || ''
          this.lte = value?.[1] || ''
        }
      },
      handCurrentLeads() {
        let onlyHandLeads = this.leadsTableData.filter((lead) => {
          return lead.selfLeadName === 'Ручной'
        })
        return onlyHandLeads
      },
      brokersList() {
        return this.$store.getters['getBrokersList']
      },
      totalOfferPrice() {
        return (this.isShowLeadObjectToModal?.offersList || []).reduce((total, offer) => total + (Number(offer.price) || 0), 0)
      }
    },
    methods: {
      statusLabel,
      isOfferEditing(index) {
        return this.editingOfferIndexes.includes(index)
      },
      toggleOfferEditing(index) {
        this.editingOfferIndexes = this.isOfferEditing(index)
          ? this.editingOfferIndexes.filter(item => item !== index)
          : [...this.editingOfferIndexes, index]
      },
      addNewOfferObject() {
        if (this.rankName !== 'admin') return
        this.isShowLeadObjectToModal.offersList.push({
          offerName: 'ЖК альфа',
          price: 10000,
          broker: this.brokersList[0]?.name || '',
          status: 'hold'
        })
        this.editingOfferIndexes = [...this.editingOfferIndexes, this.isShowLeadObjectToModal.offersList.length - 1]
      },
      renderPhoneNumber(phone) {
        let splicedPhone = phone.slice(-6)
        let renderedPhone = this.rankName === 'admin' ? phone : splicedPhone
        return renderedPhone
      },
      removeOffer(index) {
        if (this.rankName !== 'admin') return
        this.isShowLeadObjectToModal.offersList.splice(index, 1)
        this.editingOfferIndexes = this.editingOfferIndexes.filter(item => item !== index).map(item => item > index ? item - 1 : item)
      },
      async saveChangesLeadOffers() {
        try {

          this.leadUpdatedLoading = true

          let response = await this.$store.dispatch('createDataList', {
            col: 'api/leads/offers/edit',
            data: {
              leadObject: this.isShowLeadObjectToModal
            }
          })

          ElMessage({
            message: 'Лид успешно обновлен',
            type: 'success',
          })

          this.leadUpdatedLoading = false

          this.isShowModalLeadInfo = false

          await this.fetchLeads()

        } catch (e) {
          console.log(e.message)

          ElMessage({
            message: `ошибка при обнолвение оферов лида ${e.message}`,
            type: 'error',
          })
        }
      },
      handleTabClick(tab) {
        if (tab.name === 'leads') {
            this.fetchLeads()
        } else if (tab.name === 'another') {
            this.fetchLeads()
        } else if (tab.name === 'afterSync') {
            this.updateCurrentData(1, this.rowsInPage)
        }
      },
      async deleteLead(lead) {
        try { 
          let response = await this.$store.dispatch('createDataList', {
            col: 'api/leads/delete',
            data: {
              leadId: lead._id
            }
          })

          ElMessage({
            message: 'Лид успешно Удален',
            type: 'success',
          });

          await this.fetchLeads()

        } catch (e) {
          console.log(e.message)
          ElMessage({
            message: `ошибка при удаление лида ${e.message}`,
            type: 'error',
          });
        }
      },
      downloadLeads() {
        const phones = this.leadsTableData.map(item => item.phone).join('\n')
        const blob = new Blob([phones], { type: 'text/plain' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')

        a.href = url
        a.download = 'phones.txt'
        document.body.appendChild(a)
        a.click()

        document.body.removeChild(a)
        URL.revokeObjectURL(url)
      },
      openInfoModalLead(lead) {
        this.isShowLeadObjectToModal = lead
        this.editingOfferIndexes = []
        this.isShowModalLeadInfo = true
      },
      openComment(comment) {
        this.selectedComment = comment
        this.isCommentDialogVisible = true
      },
      async fetchLeads() {
        const params = {
          gte: this.gte,
          lte: this.lte,
          statuses: this.selectedStatuses,
          statusOKK: this.filterOkk,
          isUnique: this.filterUnique,
          users: this.selectedUsers
        };
  
        const response = await this.$store.dispatch('getDataList', {
          col: 'api/leads/get',
          params: params
        })
  
        this.leadsTableData = response.leads
        this.updateCurrentData(1, this.rowsInPage)
      },
      async fetchAllUsers() {
        try {
          const response = await this.$store.dispatch('getDataList', { col: 'api/users/getList' })
          this.usersList = response.data.map(user => ({
            value: user.name,
            label: user.name
          }));
        } catch (e) {
          console.log(e.message)
        }
      },
      async createHandSytemLead() {
        try {

          this.newLeadsObject.phone = this.newLeadsObject.phone.replace(/\D/g, '')

          const response = await this.$store.dispatch('createDataList', {
            col: 'api/leads/create',
            data: {
              leadObject: this.newLeadsObject
            }
          })

          ElMessage({
            message: 'Лид успешно Создан',
            type: 'success',
          });

        } catch (e) {
          console.log(e.message)
          ElMessage({
            message: `Ошибка при создании лида ${e.message}`,
            type: 'error',
            });
        }
      },
      async getUsersList() {
        let response = await this.$store.dispatch('getDataList', {
            col: 'api/users/getList'
        })
        this.usersArray = response.data
      },
      getTypeOfBadge(status) {
        if (status === 'hold') {
          return 'success'
        } else if (status === 'confirmed') {
          return 'warning'
        } else if (status === 'refused') {
          return 'danger'
        } else if (status === 'invalid') {
          return 'danger'
        } else if (status === 'breaked') {
          return 'primary'
        } else if (status === 'created') {
          return 'info'
        }
      },
      getOfferStatus(status) {
        return statusesObject[status] || { label: status || 'Не указан', type: 'info' }
      },
      getOffersTotal(lead) {
        const total = (lead.offersList || []).reduce((sum, offer) => sum + (Number(offer.price) || 0), 0)
        return total.toLocaleString('ru-RU')
      },
      formatLastPhoneCall(value) {
        if (!value || value === 'first') return 'не указана'
        const parsed = dayjs(value)
        return parsed.isValid() ? parsed.format('DD.MM.YYYY') : value
      },
      handlePageChange({ page, rowsInPage }) {
        this.rowsInPage = rowsInPage
        this.updateCurrentData(page, rowsInPage)
      },
      updateCurrentData(page, rowsInPage) {
        const start = (page - 1) * rowsInPage
        this.currentData = this.searchedLeads.slice(start, start + rowsInPage)
      },
      setPeriod(period) {
        const today = dayjs()
        this.activePeriod = period
        if (period === 'today') this.gte = this.lte = today.format('YYYY-MM-DD')
        if (period === 'yesterday') this.gte = this.lte = today.subtract(1, 'day').format('YYYY-MM-DD')
        if (period === 'week') { this.gte = today.subtract(6, 'day').format('YYYY-MM-DD'); this.lte = today.format('YYYY-MM-DD') }
        if (period === 'month') { this.gte = today.startOf('month').format('YYYY-MM-DD'); this.lte = today.format('YYYY-MM-DD') }
        this.fetchLeads()
      },
      async resetFilters() {
        this.selectedStatuses = null
        this.selectedUsers = null
        this.filterOkk = null
        this.filterUnique = null
        this.phoneSearch = ''
        this.activePeriod = 'today'
        this.gte = dayjs().format('YYYY-MM-DD')
        this.lte = dayjs().format('YYYY-MM-DD')
        await this.fetchLeads()
      }
    },
    async beforeMount() {
      await this.getUsersList()
      await this.fetchAllUsers()

      this.userObject = this.$store.getters['getUserObject']
      this.rankName = this.userObject?.rankName ?? null
    }
  }
</script>

<style>
  .leads-primary { color:var(--el-bg-color) !important; background:var(--el-text-color-primary) !important; border-color:var(--el-text-color-primary) !important; }
  .leads-primary:hover { background:var(--el-text-color-regular) !important; border-color:var(--el-text-color-regular) !important; }
  .leads-export { color:var(--el-text-color-primary); background:var(--el-bg-color); border-color:var(--el-border-color); }
  .leads-primary span, .leads-primary .el-icon { margin-right:4px; }
  .form-filter { display:grid; grid-template-columns:minmax(220px,1.3fr) repeat(4,minmax(120px,1fr)) auto; gap:10px; align-items:center; }
  .form-filter > * { min-width:0; margin-top:0 !important; }
  .date-range-filter { width:100% !important; }
  .filter-actions { display:flex; gap:8px; grid-column:span 2; justify-content:flex-end; }
  .form-filter .el-input__wrapper, .form-filter .el-select__wrapper, .form-filter .el-button { min-height:38px; height:38px; border-radius:8px; }
  .form-filter :deep(.el-select__wrapper) { height:38px !important; min-height:38px !important; flex-wrap:nowrap !important; overflow:hidden; }
  .date-range-filter { min-width:220px; }
  .filter-actions { grid-column:auto; }
  .lead-cell { display:flex; flex-direction:column; align-items:flex-start; gap:4px; }
  .lead-cell span { color:var(--el-text-color-secondary); font-size:12px; }
  .table-data { width:100%; min-width:0; overflow-x:auto; margin-top:12px; }
  .leads-results-panel { padding:18px !important; }
  .leads-results-panel, .leads-results-panel .page-panel__body, .leads-results-panel .el-tabs, .leads-results-panel .el-tab-pane { width:100%; min-width:0; }
  .leads-table { width:100% !important; min-width:100%; }
  .leads-results-panel .page-panel__header { margin-bottom:12px; padding-bottom:10px; }
  .leads-results-panel .page-panel__eyebrow { display:none; }
  .leads-results-panel h2 { margin:0; font-size:18px; }
  .leads-table .el-table__header-wrapper th { color:var(--el-text-color-secondary) !important; background:var(--el-fill-color-light) !important; font-size:12px; font-weight:650; }
  .leads-table .el-table__header-wrapper th.el-table__cell { background:var(--el-fill-color-light) !important; }
  .uniqueness-tag--unique { color:var(--el-color-success) !important; border-color:transparent !important; background:var(--lead-unique-badge-bg) !important; }
  .uniqueness-tag--repeat { color:var(--el-color-warning) !important; border-color:transparent !important; background:var(--lead-repeat-badge-bg) !important; }
  .leads-table .el-table__cell { padding-top:7px; padding-bottom:7px; }
  .leads-table .el-table-fixed-column--left { position:sticky; left:0; z-index:3; }
  .leads-results-panel .el-tabs__header { margin:0; }
  .lead-form-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:0 16px; }
  .lead-form-grid .el-select, .lead-form-grid .el-input, .lead-form-grid .el-input-number { width:100%; }
  .lead-dialog-footer { display:flex; justify-content:flex-end; gap:10px; padding-top:14px; border-top:1px solid var(--el-border-color-lighter); }
  .offers-editor { display:flex; flex-direction:column; gap:10px; max-height:60vh; overflow-y:auto; padding:2px; }
  .offer-edit-card { border:1px solid var(--el-border-color-lighter); border-radius:10px; background:var(--el-fill-color-light); }
  .offer-edit-card .el-card__body { padding:14px 16px; }
  .offer-read-top, .offer-read-actions { display:flex; align-items:center; gap:8px; }
  .offer-read-top { justify-content:space-between; }
  .offer-read-actions { flex:0 0 auto; }
  .offer-read-top > strong { font-size:14px; font-weight:600; }
  .offer-read-top > div > strong { margin-right:4px; }
  .offer-read-actions .el-button, .offer-card-actions .el-button { display:inline-flex; align-items:center; justify-content:center; width:30px; height:30px; min-height:30px; padding:0; margin:0; vertical-align:middle; }
  .offer-edit-button { color:var(--el-text-color-regular); border-color:var(--el-border-color); }
  .offer-read-meta { display:flex; align-items:center; gap:16px; margin-top:8px; color:var(--el-text-color-secondary); font-size:13px; }
  .offer-edit-head { display:grid; grid-template-columns:minmax(0,1fr) auto; align-items:end; gap:8px; }
  .offer-edit-head .el-form-item { margin-bottom:12px; }
  .offer-card-actions { display:flex; gap:6px; margin-bottom:12px; }
  .offer-edit-fields { display:grid; grid-template-columns:25fr 45fr 30fr; gap:12px; }
  .after-sync-lead-editor .offer-edit-fields { grid-template-columns:repeat(4,minmax(0,1fr)); align-items:end; }
  .after-sync-lead-editor .el-select, .after-sync-lead-editor .el-date-editor, .after-sync-lead-editor .el-input-number { width:100%; }
  .offer-edit-fields .el-form-item { min-width:0; margin-bottom:0; }
  .offer-edit-fields .el-select { width:100%; }
  .offer-card-form .el-input__wrapper, .offer-card-form .el-select__wrapper { min-height:38px; border-radius:8px; }
  .offer-delete { color:var(--el-text-color-secondary); border-color:var(--el-border-color); }
  .offer-delete:hover { color:var(--el-color-danger); border-color:var(--el-color-danger); }
  .offer-dialog-footer { display:flex; align-items:center; justify-content:space-between; gap:10px; padding-top:14px; border-top:1px solid var(--el-border-color-lighter); }
  .offer-footer-right { display:flex; justify-content:flex-end; gap:8px; margin-left:auto; }
  .after-sync-lead-editor { margin-bottom:22px; }
  .offer-summary { display:flex; width:100%; clear:both; justify-content:space-between; align-items:center; gap:12px; margin:18px 0 14px; }
  .lead-info-dialog .el-dialog__header { padding:16px 24px; border-bottom:1px solid var(--el-border-color-lighter); }
  .lead-info-dialog .el-dialog__body { padding:18px 24px; }
  .lead-info-dialog .el-dialog__footer { padding:0 24px 18px; }
  @media(max-width:1050px) { .form-filter { grid-template-columns:repeat(3,minmax(0,1fr)); } .filter-actions { grid-column:span 3; justify-content:flex-end; } }
  @media(max-width:760px) { .filter-toolbar { align-items:flex-start; flex-direction:column; } .lead-search { width:100%; flex-basis:auto; } .form-filter { grid-template-columns:repeat(2,minmax(0,1fr)); } .filter-actions { grid-column:span 2; } .offer-edit-fields { grid-template-columns:1fr; gap:8px; } .offer-read-meta { align-items:flex-start; flex-direction:column; gap:6px; } }
  @media(max-width:560px) { .form-filter,.lead-form-grid { grid-template-columns:1fr; } .filter-actions { grid-column:auto; justify-content:flex-start; } }
  .table-data {
    margin-top: 30px;
  }
</style>

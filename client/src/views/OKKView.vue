<template>
    <PageHeader
        eyebrow="Контроль качества"
        title="ОКК"
        class="okk-header"
    >
      <template #actions><el-button class="okk-neutral" @click="isManualeShow = true"><el-icon><QuestionFilled /></el-icon><span>Открыть памятку</span></el-button></template>
    </PageHeader>

    <PagePanel class="okk-filter-panel" compact>
      <div class="okk-filter-row">
        <el-date-picker v-model="gte" type="date" placeholder="Начало" format="DD.MM.YYYY" value-format="YYYY-MM-DD" class="okk-date" />
        <div class="okk-presets">
          <el-button :class="{ active: activePreset === 'today' }" @click="setPreset('today')">Сегодня</el-button>
          <el-button :class="{ active: activePreset === 'yesterday' }" @click="setPreset('yesterday')">Вчера</el-button>
        </div>
        <el-button class="okk-primary" @click="fetchLeads">Применить</el-button>
      </div>
      <p class="okk-note">При изменении статуса ОКК за прошлые даты зарплатная обновится автоматически. Ответ сервера может занять немного больше времени.</p>
    </PagePanel>

    <PagePanel :class="{ 'has-audio-player': currentAudioUrl && !showModalToAudio }"
        title="Лиды на контроле"
        class="okk-table-panel"
    >
      <template #actions>
        <el-button class="okk-primary" @click="saveLeadsData">Сохранить данные</el-button>
      </template>
    <el-table
        :data="tableData"
        :default-sort="{ prop: 'time', order: 'ascending' }"
        style="width: 100%"
    >
        <el-table-column fixed="left" :width="150" label="Дата и время" sortable :sort-method="sortByTime">
            <template #default="{ row }">
                <div class="okk-datetime"><strong>{{ row.date }}</strong><span>{{ formatLeadTime(row.time) }}</span></div>
            </template>
        </el-table-column>
        <el-table-column :width="120" prop="phone" label="Телефон"></el-table-column>

        <el-table-column :width="170" label="Лидоруб">
            <template #default="{ row }">
                <FormItemSelect v-if="usersList" v-model="row.userName" :options="usersList" @change="(value) => handleUserNameChange(row, value)" />
            </template>
        </el-table-column>

        <el-table-column :width="100" label="Запись">
            <template #default="{ row }">
                <div class="buttons-container">
                    <el-button v-for="(audio, index) in row.audioArray.slice(0, 1)" :key="index"  class="audio-button" circle plain type="primary" @click="playAudio(audio, index, row.phone)">
                        <el-icon>
                            <VideoPlay></VideoPlay>
                        </el-icon>
                    </el-button>
                    <el-button circle type="warning" plain @click="openAllAudio(row)">{{ row.audioArray.length }}</el-button>
                </div>
            </template>
        </el-table-column>

        <el-table-column :width="140" label="Уникальность">
            <template #default="{ row }">
                <el-tag :type="row.isUniquePhone ? 'success' : 'danger'" round>
                    {{ row.isUniquePhone ? 'Уникальный' : 'Повтор' }}
                </el-tag>
            </template>
        </el-table-column>

        <el-table-column :width="140" label="ЗП за лид">
            <template #default="{ row }">
                <el-input v-model="row.leadSalaryPrice" type="number"></el-input>
            </template>
        </el-table-column>
        
        <el-table-column :width="150" label="Установить ОКК">
            <template #default="{ row }">
              <el-select v-model="row.statusOKK" placeholder="Выберите статус" style="width: 120px;">
                <el-option :label="'Целевой'" :value="true"></el-option>
                <el-option :label="'Нецелевой'" :value="false"></el-option>
              </el-select>
            </template>
        </el-table-column>
        
        <el-table-column :width="130" label="Комментарий">
            <template #default="{ row }">
                <el-tooltip v-if="row.commentOKK" :content="row.commentOKK" placement="top" :show-after="250"><el-button @click="openModalToComment(row)">{{ row.commentOKK ? 'Изменить' : '+' }}</el-button></el-tooltip>
                <el-button v-else @click="openModalToComment(row)">Добавить</el-button>
            </template>
        </el-table-column>

        <el-table-column prop="selfLeadName" :width="140" label="Сам перевел" />
        <el-table-column prop="broker" :width="200" label="Брокер"></el-table-column>

        <el-table-column prop="residenceStatus" :width="200" label="Статус">
            <template #default="{ row }">
              <div style="display: flex; align-items: center;">
                <el-select v-model="row.residenceStatus" class="residence-status-select">
                  <template #label="{ label, value }"><span :class="`status-option--${getTypeOfBadge(value)}`">{{ label }}</span></template>
                  <el-option v-for="status in allStatuses" :key="status" :label="statusLabel(status)" :value="status">
                    <span :class="`status-option--${getTypeOfBadge(status)}`">{{ statusLabel(status) }}</span>
                  </el-option>
                </el-select>

              </div>
            </template>
        </el-table-column>

        <el-table-column :width="100" label="Проверен">
            <template #default="{ row }">
                <el-checkbox v-model="row.isEdited"></el-checkbox>
            </template>
        </el-table-column>

        <el-table-column :width="90" label="Изменить">
            <template #default="{ row }">
                <el-button circle plain type="primary" @click="openEditModal(row)">
                    <el-icon>
                        <Edit />
                    </el-icon>
                </el-button>
            </template>
        </el-table-column>

    </el-table>

    <div v-if="isAudioLoading && !showModalToAudio">
        <p>Идет загрузка Аудио</p>
    </div>

    <div v-if="currentAudioUrl && !showModalToAudio" class="okk-sticky-player">
        <div class="player-track-info"><strong>{{ currentLeadPhone || 'Запись звонка' }}</strong><span>Запись №{{ activeAudioIndex + 1 || 1 }}<template v-if="allLeadAudioArray?.length"> из {{ allLeadAudioArray.length }}</template></span></div>
        <div class="player-controls"><el-button circle class="player-control" aria-label="Назад на 5 секунд" @click="skipAudio(-5)">−5</el-button><el-button circle class="player-main-button" :disabled="isAudioLoading" @click="togglePlay"><el-icon><VideoPause v-if="isPlaying" /><VideoPlay v-else /></el-icon></el-button><el-button circle class="player-control" aria-label="Вперёд на 5 секунд" @click="skipAudio(5)">+5</el-button></div>
        <el-slider :disabled="isAudioLoading" v-model="progress" :max="duration || 1" @change="seek" class="player-slider" tooltip="hover" tooltip-format="{value}s" />
        <span class="player-time">{{ formatTime(currentTime) }} / {{ formatTime(duration) }}</span>
        <el-button class="speed-button" @click="cycleSpeed">{{ playbackRate }}x</el-button>
        <el-button circle class="player-close" aria-label="Закрыть плеер" @click="closePlayer"><el-icon><Close /></el-icon></el-button>
        <audio ref="audio" :src="currentAudioUrl"></audio>
    </div>
    </PagePanel>

    <el-dialog title="Памятка для ОКК" v-model="isManualeShow" width="480px" class="okk-dialog">
        <ol class="okk-guide">
          <li>Здесь можно изменять статус ОКК и назначать лидоруба в колонках «Лидоруб» и «Установить ОКК».</li>
          <li>Чтобы изменения сохранились и программа не перезаписала их при следующем обновлении, поставьте галочку в колонке «Проверен» и нажмите «Сохранить данные».</li>
        </ol>
    </el-dialog>


    <el-dialog :title="`Записи звонков${currentLeadPhone ? ` · ${currentLeadPhone}` : ''}`" v-model="showModalToAudio" width="500px" class="okk-dialog audio-dialog">
        <div class="audio-list">
          <div v-for="(audio, index) in allLeadAudioArray" :key="audio + index" class="record-row" :class="{ 'is-active': activeAudioIndex === index && currentAudioUrl === audio }" @click="playAudio(audio, index)">
            <div class="record-left"><el-button circle class="record-play" :aria-label="activeAudioIndex === index && isPlaying ? 'Пауза' : 'Воспроизвести'" @click.stop="playAudio(audio, index)"><el-icon><VideoPause v-if="activeAudioIndex === index && isPlaying" /><VideoPlay v-else /></el-icon></el-button><span>Запись №{{ index + 1 }}</span></div>
            <div class="record-right"><span class="record-duration">{{ activeAudioIndex === index && duration ? formatTime(duration) : '—:——' }}</span><el-tooltip content="Скачать запись"><el-button circle class="record-download" aria-label="Скачать запись" tag="a" :href="audio" target="_blank" :download="`recording-${index + 1}.mp3`" @click.stop><el-icon><Download /></el-icon></el-button></el-tooltip></div>
          </div>
        </div>

        <div v-if="isAudioLoading && showModalToAudio" class="audio-loading">Загружается запись…</div>

        <div v-if="currentAudioUrl" class="modal-player">
            <div class="player-controls"><el-button circle class="record-skip" aria-label="Назад на 5 секунд" @click="skipAudio(-5)">−5</el-button><el-button circle class="modal-play" :disabled="isAudioLoading" @click="togglePlay"><el-icon><VideoPause v-if="isPlaying" /><VideoPlay v-else /></el-icon></el-button><el-button circle class="record-skip" aria-label="Вперёд на 5 секунд" @click="skipAudio(5)">+5</el-button></div>
            <el-slider :disabled="isAudioLoading" v-model="progress" :max="duration || 1" @change="seek" class="modal-slider" tooltip="hover" tooltip-format="{value}s" />
            <span class="player-time">{{ formatTime(currentTime) }} / {{ formatTime(duration) }}</span>
            <el-button class="speed-button" @click="cycleSpeed">{{ playbackRate }}x</el-button>
            <audio ref="audio" :src="currentAudioUrl"></audio>
        </div>

    </el-dialog>

    <el-dialog title="Изменение комментария" v-model="showModalToComment" width="560px" class="okk-dialog">
        <el-form v-if="isEditedLeadObject" :model="isEditedLeadObject" label-position="top">
          <el-form-item label="Комментарий"><el-input v-model="isEditedLeadObject.commentOKK" type="textarea" :rows="4" /></el-form-item>
        </el-form>
        <template #footer><div class="okk-dialog-footer okk-comment-footer">
          <el-button type="danger" plain class="okk-button" @click="isEditedLeadObject.commentOKK = '';setChanges()">Удалить комментарий</el-button>
          <div><el-button class="okk-button" @click="showModalToComment = false">Отмена</el-button><el-button class="okk-primary" @click="setChanges">Сохранить</el-button></div>
        </div></template>
    </el-dialog>

    <el-dialog title="Редактирование лида" v-model="isEditLeadInfo" width="620px" class="okk-dialog">
        <el-form v-if="isEditedLeadObject" :model="isEditedLeadObject" label-position="top">
          <el-row :gutter="12">
            <el-col :span="12"><el-form-item label="Цена оффера" prop="price"><el-input v-model="isEditedLeadObject.price" type="number" placeholder="Введите цену" /></el-form-item></el-col>
            <el-col :span="12"><el-form-item label="ЗП за лид" prop="leadSalaryPrice"><el-input v-model="isEditedLeadObject.leadSalaryPrice" type="number" placeholder="ЗП за лид" /></el-form-item></el-col>
          </el-row>
            <el-form-item label="Статус резиденции" prop="residenceStatus">
                <el-select v-model="isEditedLeadObject.residenceStatus" placeholder="Выберите статус">
                    <el-option v-for="(status, idx) in allStatuses" :key="idx" :label="statusLabel(status)" :value="status" />
                </el-select>
            </el-form-item>
    
            <el-form-item label="Брокер" prop="broker">
                <!-- <el-input v-model="isEditedLeadObject.broker" placeholder="Введите имя брокера"></el-input> -->
                <FormItemSelect v-if="brokersList.length > 0" v-model="isEditedLeadObject.broker" :options="brokersList" valueKey="name" labelKey="name" />
            </el-form-item>

        </el-form>
        <template #footer><div class="okk-dialog-footer"><el-button class="okk-button" @click="isEditLeadInfo = false">Отмена</el-button><el-button class="okk-primary" @click="setChanges">Применить изменения</el-button></div></template>
    </el-dialog>

</template>




<script>

    import { leadStatusLabel as statusLabel } from '@/utils/leadStatuses'
    import '../assets/okk-view.css'
    import { ElButton, ElSlider } from 'element-plus'
    import { VideoPlay, VideoPause, Edit, Check, Close, QuestionFilled, Download } from '@element-plus/icons-vue'
    import { ElMessage } from 'element-plus';
    import FormItemSelect from '../components/FormItemSelect.vue'
    import axios from 'axios'
    import dayjs from 'dayjs'

    export default {
    components: {
        ElButton,
        ElSlider,
        VideoPlay,
        VideoPause,
        FormItemSelect,
        Edit,
        Check,
        Close,
        QuestionFilled,
        Download
    },
    data() {
        return {
            tableData: [],
            gte: dayjs().format('YYYY-MM-DD'),
            activePreset: 'today',
            currentAudioUrl: null,
            currentLeadPhone: '',
            activeAudioIndex: 0,
            playbackRate: 1,
            playbackRates: [1, 1.25, 1.5, 2],
            isPlaying: false,
            currentTime: 0,
            duration: 0,
            progress: 0,
            usersList: null,
            isManualeShow: false,
            isEditLeadInfo: false,
            isEditedLeadObject: null,
            allStatuses: ['hold', 'confirmed', 'refused', 'breaked', 'invalid', 'created'],
            showModalToComment: false,
            allLeadAudioArray: null,
            showModalToAudio: false,
            isAudioLoading: false,
        }
    },
    computed: {
        brokersList() {
            return this.$store.getters['getBrokersList']
        }
    },
    methods: {
        statusLabel,
        async fetchLeads() {
            const response = await this.$store.dispatch('getDataList', {
                col: 'api/leads/get',
                params: {
                    gte: dayjs(this.gte).format('YYYY-MM-DD'),
                    lte: dayjs(this.gte).format('YYYY-MM-DD')
                }
            })

            this.tableData = [...response.leads].sort(this.sortByTime)
        },
        setPreset(preset) {
            const today = dayjs()
            this.activePreset = preset
            if (preset === 'today') this.gte = today.format('YYYY-MM-DD')
            if (preset === 'yesterday') this.gte = today.subtract(1, 'day').format('YYYY-MM-DD')
            if (preset === 'week') this.gte = today.subtract(6, 'day').format('YYYY-MM-DD')
            this.fetchLeads()
        },
        getLeadTimestamp(lead) {
            if (!lead?.date || !lead?.time) {
                return Number.MAX_SAFE_INTEGER
            }

            const timestamp = dayjs(`${lead.date}T${lead.time}`).valueOf()

            return Number.isFinite(timestamp) ? timestamp : Number.MAX_SAFE_INTEGER
        },
        sortByTime(firstLead, secondLead) {
            return this.getLeadTimestamp(firstLead) - this.getLeadTimestamp(secondLead)
        },
        formatLeadTime(time) {
            if (!time) {
                return '—'
            }

            return String(time).slice(0, 8)
        },
        setNewStatus(status, lead) {
            
        },
        handleUserNameChange(row, newUserName) {
            const newUserIdByNewUserName = this.usersList.find((user) => {
                return user.label === newUserName
            })._id

            row.user = newUserIdByNewUserName
        },
        openAllAudio(lead) {
            this.allLeadAudioArray = lead.audioArray
            this.currentLeadPhone = lead.phone || ''
            this.activeAudioIndex = -1
            this.showModalToAudio = true
        },
        openEditModal(lead) {
            this.isEditedLeadObject = lead
            this.isEditLeadInfo = true
        },
        openModalToComment(lead) {
            this.isEditedLeadObject = lead
            this.showModalToComment = true
        },
        async saveLeadsData() {

            const response = await this.$store.dispatch('createDataList', {
                col: "api/leads/upsert",
                data: {
                    leadsData: this.tableData,
                    date: this.gte
                }
            })

            ElMessage({
                message: 'Лиды успешно изменены',
                type: 'success',
            });
        },
        async setChanges() {
            try {
                const response = await this.$store.dispatch('createDataList', { 
                    col: 'api/leads/edit',
                    data: {
                        editedLead: this.isEditedLeadObject
                    }
                 })
                 ElMessage({
                    message: 'Лид успешно редактирвоаный',
                    type: 'success',
                });
                this.isEditLeadInfo = false
                this.showModalToComment = false
            } catch (e) {
                console.log(e.message)
                ElMessage({
                    message: `ошибка ${e.message} (((`,
                    type: 'error',
                });
            }
        },
        async fetchAllUsers() {
            try {
                const response = await this.$store.dispatch('getDataList', { col: 'api/users/getList' })
                this.usersList = response.data.map(user => ({
                    value: user.name,
                    label: user.name,
                    _id: user._id
                }));
            } catch (e) {
                console.log(e.message)
            }
        },
        getTypeOfBadge(status) {
            return ({ hold: 'success', created: 'info', invalid: 'danger', breaked: 'primary', confirmed: 'warning', refused: 'danger' })[status] || 'info'
        },
        async playAudio(audioUrl, index = 0, phone = null) {
            this.currentAudioUrl = audioUrl
            this.activeAudioIndex = index
            if (phone) this.currentLeadPhone = phone
            this.isAudioLoading = true
            this.currentTime = 0
            this.progress = 0
            this.duration = 0
            this.isPlaying = false

            const loadAudio = (audio) => {
                return new Promise((resolve) => {
                    audio.onloadedmetadata = () => {
                        this.duration = audio.duration
                        this.isAudioLoading = false
                        resolve()
                    }
                })
            }

            this.$nextTick(async () => {
                const audio = this.$refs.audio
                audio.src = this.currentAudioUrl
                audio.playbackRate = this.playbackRate
                audio.load()

                await loadAudio(audio)

                await audio.play()
                this.isPlaying = true

                audio.ontimeupdate = () => {
                    this.currentTime = audio.currentTime
                    this.progress = audio.currentTime
                }

                audio.onended = () => {
                    this.isPlaying = false
                }
            })
        },
        togglePlay() {
            const audio = this.$refs.audio
            if (!audio) return
            
            if (this.isPlaying) {
                audio.pause()
                this.isPlaying = false
            } else {
                audio.play()
                this.isPlaying = true
            }
        },
        seek() {
        const audio = this.$refs.audio
        if (audio) {
            audio.currentTime = this.progress
            if (!this.isPlaying) {
            audio.play()
            this.isPlaying = true
            }
        }
        },
        skipAudio(seconds) {
            const audio = this.$refs.audio
            if (!audio) return
            audio.currentTime = Math.max(0, Math.min(this.duration, audio.currentTime + seconds))
            this.currentTime = audio.currentTime
            this.progress = audio.currentTime
        },
        cycleSpeed() {
            const index = this.playbackRates.indexOf(this.playbackRate)
            this.playbackRate = this.playbackRates[(index + 1) % this.playbackRates.length]
            if (this.$refs.audio) this.$refs.audio.playbackRate = this.playbackRate
        },
        closePlayer() {
            const audio = this.$refs.audio
            if (audio) audio.pause()
            this.isPlaying = false
            this.currentAudioUrl = null
            this.currentTime = 0
            this.progress = 0
            this.duration = 0
        },
        formatTime(seconds) {
            const min = Math.floor(seconds / 60)
            const sec = Math.floor(seconds % 60)
            return `${min}:${sec < 10 ? '0' + sec : sec}`
        },
    },
    async beforeMount() {
        await this.fetchLeads()
        await this.fetchAllUsers()
    }
    }
</script>

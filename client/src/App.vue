<template>
  <el-container class="main-menu">
    <el-aside
      v-if="showSidebar && !isLoading"
      class="app-sidebar"
      :class="{ 'app-sidebar--collapsed': !isShowMenu && !isMobile }"
      :width="isShowMenu ? fullSidebarWidth : miniSizeSidebar"
    >
      <el-menu
        class="app-sidebar__menu"
        :default-active="$route.path"
        :collapse="!isShowMenu && !isMobile"
        :collapse-transition="false"
        background-color="transparent"
        text-color="#cbd5e1"
        active-text-color="#fff"
        router
      >

        <div
          class="app-sidebar__brand"
          :style="{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: isShowMenu ? '0 20px' : '0' }"
        >

          <div style="display: flex; align-items: center;">
            <img src="https://m-files.cdnvideo.ru/lpfile/1/7/1/17132b3c0df3b9802560ee27788e85d5/-/crop/0x0x640x640/-/resize/94/-/resize/1920/f.png" class="logo" />
            <span v-if="isShowMenu" style="text-align: center; color: white; margin-left: 10px;">HBA Лидорубы</span>
          </div>

          <el-button v-if="isShowMenu && isMobile" @click="isShowMenu =! isShowMenu" type="warning" circle>
            <el-icon>
              <ArrowDown />
            </el-icon>
          </el-button>

        </div>

        <template v-for="(item, index) in menuItems" :key="index">
          <el-tooltip v-if="!item.condition || item.condition()" :content="item.label" :disabled="isShowMenu" placement="right">
            <el-menu-item :index="item.path" :to="item.path" :disabled="item.disabled">
              <el-icon>
                <component :is="item.icon" />
              </el-icon>
              <span v-if="isShowMenu">{{ item.label }}</span>
            </el-menu-item>
          </el-tooltip>
        </template>

        <div class="app-sidebar__footer">
          <span class="app-sidebar__status"></span>
          <div v-if="isShowMenu">
            <strong>Система активна</strong>
            <small>CRM · HBA</small>
          </div>
        </div>

      </el-menu>
    </el-aside>

    <el-main class="workspace-main" :class="{ 'dark': isDark }" v-if="showNotMobileFull">
      <AppHeader v-if="showSidebar" @updateTheme="updateTheme" :userName="userName" :offersList="activeOffersArr" :onClickMenu="collapse" />
      <router-view></router-view>
    </el-main>
  </el-container>
</template>

<style>

.el-header {
  background-color: var(--background-color);
  color: var(--text-color);
}

.collapse-btn {
  margin-top: auto;
  margin-bottom: 20px;
  background-color: rgb(26, 25, 25) !important;
  width: 30px !important;
  margin-left: calc(50% - 15px);
}

.collapse-btn:hover {
  background-color: rgb(49, 48, 48);
}

.main-menu {
  width: 100%;
  height: 100vh;
  overflow: hidden;
  display: flex;
  align-items: stretch;
}

.logo {
  width: 30px;
  height: 30px;
  text-align: center;
}

</style>

<script>
import { markRaw } from 'vue'
import { useRoute } from 'vue-router'
import { User, House, Service, Star, View, Money, Phone, ArrowRight, ArrowDown, Menu, List, Coin, Histogram, DataAnalysis, Discount, DocumentChecked, Clock, DataBoard, Setting, Key } from '@element-plus/icons-vue'
import AppHeader from './components/AppHeader.vue'

export default {
  data() {
    return {
      userObject: null,
      userName: '',
      rankName: '',
      route: null,
      menuItems: [],
      isLoading: true,
      isMobile: true,
      isShowMenu: true, // на десктопе показываем полное меню
      activeOffersArr: null,
      isDark: false
    }
  },
  components: {
    ArrowDown,
    ArrowRight,
    Menu,
    User,
          AppHeader,
    List,
    Phone,
          Histogram
  },
  computed: {
    showSidebar() {
      return this.route.path !== '/login'
    },
    // ширина открытого развернутого сайдбара
    fullSidebarWidth() {
      return this.isMobile ? '100%' : '224px'
    },
    // ширина свернутого меню (мини версия для мобилки : десктоп)
    miniSizeSidebar() {
      return this.isMobile ? '0px' : '72px'
    },
    showNotMobileFull() {
      let isShow = true
      if (this.isMobile === true) {
        isShow = this.isShowMenu ? false : true
      }
      return isShow
    }
  },
  methods: {
    initializeMenu() {
      this.menuItems = [
        {
          label: 'Главная',
          path: '/',
          icon: markRaw(House),
          condition: null,
        },
        {
          label: 'Лиды',
          path: '/leads',
          icon: markRaw(Service),
          condition: null,
        },
        {
          label: 'Работа с лидами',
          path: '/leadsNew',
          icon: markRaw(Phone),
          condition: null
        },
        {
          label: 'Пользователи',
          path: '/users',
          icon: markRaw(View),
          condition: () => this.rankName === 'admin',
        },
        {
          label: 'Зарплатная',
          path: '/salary',
          icon: markRaw(Money),
          condition: null,
        },
        // TODO потмо мб вернуть когда то когад скажут мб
        // {
        //   label: 'ЗП РОПа',
        //   path: '/rop-salary',
        //   icon: markRaw(Discount),
        //   condition: () => this.rankName === 'admin',
        // },
        {
          label: 'ОКК',
          path: '/okk',
          icon: markRaw(Star),
          condition: () => this.rankName === 'admin',
        },
        {
          label: 'Трансферы',
          path: '/transfers',
          icon: markRaw(List),
          condition: () => this.rankName === 'admin'
        },
        {
          label: 'Бонусы',
          path: '/bonuses',
          icon: markRaw(Coin),
          condition: () => this.rankName === 'admin'
        },
        {
          label: 'Аналитика РОПа',
          path: '/rop',
          icon: markRaw(Histogram),
          condition: () => this.rankName === 'admin'
        },
        {
          label: 'Аналитика баз',
          path: '/base-analytics',
          icon: markRaw(DataAnalysis),
          condition: () => this.rankName === 'admin'
        },
        {
          label: 'Лиды проектов',
          path: '/calls-projects',
          icon: markRaw(DataBoard),
          condition: () => this.rankName === 'admin'
        },
        {
          label: 'Проекты для крона',
          path: '/calls-projects-settings',
          icon: markRaw(Setting),
          condition: () => this.rankName === 'admin'
        },
        {
          label: 'Токены интеграций',
          path: '/tokens',
          icon: markRaw(Key),
          condition: () => this.rankName === 'admin'
        },
        {
          label: 'История сверок',
          path: '/residence-sync-history',
          icon: markRaw(Clock),
          condition: () => this.rankName === 'admin'
        },
        {
          label: 'Сверка резиденции',
          path: '/residence-reconciliation',
          icon: markRaw(DocumentChecked),
          condition: () => this.rankName === 'admin',
          disabled: true
        }
        // {
        //   label: 'Сверка',
        //   path: '/phones',
        //   icon: Phone,
        //   condition: () => this.rankName === 'admin'
        // }
      ]
    },
    updateTheme() {
      this.isDark = !this.isDark;
      if (this.isDark) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
    },
    async fetchResidenceOffers() {
      try {
        const response = await this.$store.dispatch('getDataList', {
          col: 'api/residence/offersList',
          params: {}
        })
        this.activeOffersArr = response.data
      } catch (e) {
        console.log(e.message)
      }
    },
    collapse() {
      this.isShowMenu =! this.isShowMenu
    }
  },
  async beforeMount() {
    this.route = this.$router.currentRoute
    this.userObject = this.$store.getters['getUserObject']
    this.rankName = this.userObject?.rankName ?? null
    this.userName = this.userObject?.name ?? null
    this.initializeMenu()
    console.log(this.userObject)
    this.isLoading = false

    this.fetchResidenceOffers()

    this.isMobile = window.innerWidth < 480 ? true : false
    this.isShowMenu = !this.isMobile

  }
}
</script>

import { createStore } from 'vuex'
import axios from 'axios'

const api = axios.create()

const store = createStore({
  state: {
    apiBaseURL: '/',
    userObject: null,
    accessToken: null,
    brokersList: [],
  },
  getters: {
    getApiBaseURL: (state) => state.apiBaseURL,
    getUserObject: (state) => state.userObject,
    // отдать знаечние на фронт в компонент
    getBrokersList: (state) => state.brokersList,
  },
  mutations: {
    setApiBaseURL(state, url) {
      state.apiBaseURL = url
    },
    setAuthSession(state, { userObject, accessToken }) {
      state.userObject = userObject
      state.accessToken = accessToken
      sessionStorage.setItem('userObject', JSON.stringify(userObject))
      sessionStorage.setItem('accessToken', accessToken)
    },
    clearUserObject(state) {
      state.userObject = null
      state.accessToken = null
      sessionStorage.removeItem('userObject')
      sessionStorage.removeItem('accessToken')
    },
    // мутация которая изменяет знаечние в store переменую
    setBrokersList(state, brokers) {
      state.brokersList = brokers
    }
  },
  actions: {
    // GET запрос
    async getDataList({ state }, { col, params }) {
      try {
        const response = await api.get(`${state.apiBaseURL}${col}`, { params })
        return response.data
      } catch (error) {
        console.error(error)
        throw error
      }
    },
    // POST запрос
    async createDataList({ state }, { col, data }) {
      try {
        const response = await api.post(`${state.apiBaseURL}${col}`, data)
        return response.data
      } catch (error) {
        console.error(error)
        throw error
      }
    },
    async uploadDataList({ state }, { col, data }) {
      try {
        const response = await api.post(`${state.apiBaseURL}${col}`, data)
        return response.data
      } catch (error) {
        console.error(error)
        throw error
      }
    },
    // PUT запрос
    async updateDataList({ state }, { col, data }) {
      try {
        const response = await api.put(`${state.apiBaseURL}${col}`, data)
        return response.data
      } catch (error) {
        console.error(error)
        throw error
      }
    },
    // DELETE запрос
    async deleteDataList({ state }, { col, data }) {
      try {
        const response = await api.delete(`${state.apiBaseURL}${col}`, { data })
        return response.data
      } catch (error) {
        console.error(error)
        throw error
      }
    },
    // вызов функции для получения данных
    async getBrokersList({ commit, state }) {
      try {
        
        const response = await api.get(`${state.apiBaseURL}api/residence/brokersList`)
        let brokersList = response.data.brokers

        console.log(response)

        // вызов той самой мутации чтобы в нее передать маисв новое занчение и присвоить его в store 
        // потом в геттере отдаст
        commit('setBrokersList', brokersList)


      } catch (e) {
        console.log(e.message)
      }
    }
  },
})


// TODO: здесь можно сделат ьчтобы при ините фронтенда приложения в vuex сразу выызвались какие то экшены (и не только)

api.interceptors.request.use(config => {
  const token = store.state.accessToken
  const url = new URL(config.url, window.location.origin)
  if (token && url.origin === window.location.origin && url.pathname.startsWith('/api/')) {
    config.headers.set('Authorization', `Bearer ${token}`)
  }
  return config
})

api.interceptors.response.use(undefined, error => {
  error.config?.headers?.delete?.('Authorization')
  if (error.response?.status === 403 && error.response.data?.code === 'AUTH_REQUIRED' && window.location.pathname !== '/login') {
    store.commit('clearUserObject')
    window.location.replace('/login')
  }
  return Promise.reject(error)
})

localStorage.removeItem('userObject')
const storedUser = sessionStorage.getItem('userObject')
const accessToken = sessionStorage.getItem('accessToken')
if (storedUser && accessToken) {
  store.commit('setAuthSession', { userObject: JSON.parse(storedUser), accessToken })
  if (window.location.pathname !== '/login') store.dispatch('getBrokersList')
}

export default store

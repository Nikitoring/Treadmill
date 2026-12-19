import { createRouter, createWebHistory } from 'vue-router'
import { defineRouter } from '@quasar/app-vite'
import HomePage from '../pages/HomePage.vue'
import DevicesPage from '../pages/DevicesPage.vue'
import DeviceExplorerPage from '../pages/DeviceExplorerPage.vue'
import CharacteristicInspectorPage from '../pages/CharacteristicInspectorPage.vue'

export default defineRouter(() =>
  createRouter({
    history: createWebHistory(),
    routes: [
      { path: '/', component: HomePage },
      { path: '/devices', component: DevicesPage },
      { path: '/explorer', component: DeviceExplorerPage },
      { path: '/inspector', component: CharacteristicInspectorPage }
    ]
  })
)

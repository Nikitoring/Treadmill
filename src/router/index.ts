import { createRouter, createWebHistory } from 'vue-router'
import { defineRouter } from '@quasar/app-vite'
import HomePage from '../pages/HomePage.vue'

export default defineRouter(() =>
  createRouter({
    history: createWebHistory(),
    routes: [{ path: '/', component: HomePage }]
  })
)

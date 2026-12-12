import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { Quasar } from 'quasar'
import quasarLang from 'quasar/lang/ru'
import 'quasar/src/css/index.sass'
import App from './App.vue'
import router from './router'
import './css/app.scss'

createApp(App).use(Quasar, { plugins: {}, lang: quasarLang }).use(createPinia()).use(router).mount('#q-app')

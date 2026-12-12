import { defineConfig } from '@quasar/app-vite'

export default defineConfig(() => ({
  boot: ['pinia'],
  css: ['app.scss'],
  extras: [],
  build: {
    target: { browser: ['es2022', 'chrome120', 'safari16'] },
    vueRouterMode: 'history',
    typescript: { strict: true, vueShim: true }
  },
  framework: { plugins: [] },
  devServer: { open: false },
  animations: [],
  sourceFiles: { rootComponent: 'src/App.vue', router: 'src/router/index' }
}))

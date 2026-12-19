<script setup lang="ts">
import { computed, inject, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { applegateHomeRunProfile, isProfileNameMatch } from '../shared/ble/device-profile'
import { SESSION_KEY } from '../features/ble-explorer/session-key'

const providedSession = inject(SESSION_KEY)
const router = useRouter()
if (!providedSession) throw new Error('BLE session was not provided')
const session = providedSession
const scanning = computed(() => session.status === 'scanning')
const toggleScan = () => scanning.value ? session.stopScan() : session.startScan()
async function connect(id: string) {
  const device = session.devices.find((item) => item.id === id)
  if (!device) return
  await session.connect(device)
  if (session.status === 'connected') await router.push('/explorer')
}
onBeforeUnmount(() => { if (scanning.value) void session.stopScan() })
</script>

<template>
  <main class="page-shell">
    <header class="topbar"><RouterLink to="/">‹ Treadmill</RouterLink><span>{{ session.mode === 'mock' ? 'DEMO' : 'BLE' }}</span></header>
    <section class="intro"><p class="eyebrow">BLE EXPLORER</p><h1>Устройства</h1><p>Обнаружение BLE устройств поблизости</p></section>
    <div class="toolbar">
      <button class="primary" :disabled="session.status === 'connecting' || session.status === 'connected'" @click="toggleScan">
        {{ scanning ? 'Остановить поиск' : 'Сканировать' }}
      </button>
      <span class="status-text" role="status">{{ scanning ? 'Поиск…' : session.mode === 'mock' ? 'Mock: физический BLE не используется' : session.mode === 'web' ? 'Web Bluetooth доступен; разрешение при выборе' : session.bluetoothAvailable ? 'Bluetooth доступен' : 'Проверка Bluetooth' }}</span>
    </div>
    <p v-if="session.error" class="error" role="alert">{{ session.error }}</p>
    <button v-if="session.error && session.mode === 'web'" class="secondary mock-fallback" @click="session.useMockMode()">Продолжить в Mock режиме</button>
    <div v-if="!session.devices.length" class="empty">{{ scanning ? 'Поблизости ищутся все BLE устройства.' : 'Нажмите «Сканировать», чтобы найти устройства.' }}</div>
    <ul class="device-list">
      <li v-for="device in session.devices" :key="device.id" class="device-card">
        <div class="device-icon">⌁</div><div class="device-info">
          <strong>{{ device.name || 'Неизвестное устройство' }}</strong>
          <span>{{ device.rssi ?? '—' }} dBm · сигнал обновлён {{ device.lastSeenAt ? new Date(device.lastSeenAt).toLocaleTimeString() : '—' }} <template v-if="device.services.length">· {{ device.services.length }} рекламируемых сервисов</template></span>
          <span v-if="isProfileNameMatch(device.name)" class="profile-tag">{{ applegateHomeRunProfile.label }} · профиль-подсказка</span>
        </div>
        <button class="secondary" :disabled="session.status === 'connecting' || session.status === 'connected'" @click="connect(device.id)">Подключить</button>
      </li>
    </ul>
    <footer>Explorer работает в режиме пассивного чтения. Запись характеристик отключена.</footer>
  </main>
</template>

<style scoped>
.page-shell{max-width:760px;margin:auto;padding:20px 20px 40px;color:#182538}.topbar{display:flex;justify-content:space-between;align-items:center;font-size:14px}.topbar a{color:#315d8c;text-decoration:none}.topbar span,.profile-tag{font-size:11px;letter-spacing:.04em;color:#3c6b55}.intro{margin:38px 0 24px}.eyebrow{font-size:11px;font-weight:700;letter-spacing:.15em;color:#567391;margin:0 0 8px}h1{font-size:34px;margin:0 0 8px}.intro p:last-child{color:#718094}.toolbar{display:flex;align-items:center;gap:14px;margin-bottom:20px}.primary,.secondary{border:0;border-radius:12px;padding:12px 18px;font-weight:650;cursor:pointer}.primary{background:#173f69;color:white}.secondary{background:#edf4fb;color:#204e7a}.primary:disabled,.secondary:disabled{opacity:.5}.mock-fallback{margin:0 0 16px}.status-text{font-size:13px;color:#65758a}.empty{padding:30px 18px;border:1px dashed #cbd4df;border-radius:16px;color:#718094;text-align:center}.device-list{list-style:none;padding:0;display:grid;gap:10px}.device-card{display:flex;align-items:center;gap:14px;padding:15px;border:1px solid #e1e7ee;border-radius:16px;background:#fff}.device-icon{display:grid;place-items:center;flex:none;width:42px;height:42px;border-radius:13px;background:#f0f5fa;color:#315d8c;font-size:23px}.device-info{display:grid;gap:5px;flex:1;min-width:0}.device-info strong{overflow-wrap:anywhere}.device-info span{font-size:12px;color:#718094}.profile-tag{color:#3c6b55!important}.error{color:#a73535}footer{margin-top:30px;color:#778393;font-size:12px;line-height:1.5}@media(max-width:520px){.device-card{align-items:flex-start;flex-wrap:wrap}.device-info{width:calc(100% - 60px)}.secondary{margin-left:56px}}
</style>

<script setup lang="ts">
import { computed, inject } from 'vue'
import { useRoute } from 'vue-router'
import { SESSION_KEY } from '../features/ble-explorer/session-key'
import { knownCharacteristicName } from '../shared/ble/device-profile'

const session = inject(SESSION_KEY)
const route = useRoute()
if (!session) throw new Error('BLE session was not provided')
const serviceUuid = String(route.query.service ?? '')
const characteristicUuid = String(route.query.characteristic ?? '')
const characteristic = computed(() => session.services.find((service) => service.uuid.toLowerCase() === serviceUuid.toLowerCase())?.characteristics.find((item) => item.uuid.toLowerCase() === characteristicUuid.toLowerCase()))
const events = computed(() => session.events.filter((event) => event.serviceUuid?.toLowerCase() === serviceUuid.toLowerCase() && event.characteristicUuid?.toLowerCase() === characteristicUuid.toLowerCase()))
const latestValue = computed(() => events.value.find((event) => event.hex))
function timestamp(value?: string) { return value ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'medium', fractionalSecondDigits: 3 }).format(new Date(value)) : 'Нет данных' }
function ascii(hex?: string) { return hex ? hex.split(' ').map((byte) => { const code = Number.parseInt(byte, 16); return code >= 32 && code <= 126 ? String.fromCharCode(code) : '·' }).join('') : '' }
async function copy(value?: string) { if (value) await navigator.clipboard.writeText(value) }
</script>

<template>
  <main class="page-shell">
    <header class="topbar"><RouterLink to="/explorer">‹ GATT Explorer</RouterLink><span>{{ session.status }}</span></header>
    <section class="intro"><p class="eyebrow">CHARACTERISTIC INSPECTOR</p><h1>{{ knownCharacteristicName(characteristicUuid) || 'Characteristic' }}</h1><p>{{ characteristicUuid }}</p></section>
    <section class="data-card"><span>Service UUID</span><strong>{{ serviceUuid }}</strong><span>Characteristic UUID</span><strong>{{ characteristicUuid }}</strong><div class="properties"><span v-for="property in characteristic?.properties ?? []" :key="property">{{ property.toUpperCase() }}</span><span v-if="!characteristic?.properties.length">Properties unavailable</span></div></section>
    <div class="controls">
      <button v-if="characteristic?.properties.includes('read')" class="primary" @click="session.read(serviceUuid, characteristicUuid)">Read value</button>
      <button v-if="characteristic?.properties.includes('notify') || characteristic?.properties.includes('indicate')" class="secondary" @click="session.toggleSubscription(serviceUuid, characteristicUuid)">{{ session.isSubscribed(serviceUuid, characteristicUuid) ? 'Unsubscribe' : 'Subscribe to updates' }}</button>
      <span v-if="characteristic?.properties.includes('write') || characteristic?.properties.includes('writeWithoutResponse')" class="read-only">WRITE disabled</span>
    </div>
    <section class="data-card"><h2>Последнее полученное значение</h2><p>Получено: {{ timestamp(latestValue?.timestamp) }}</p><p v-if="latestValue">{{ latestValue.length }} bytes</p><pre v-if="latestValue">{{ latestValue.hex }}</pre><p v-if="latestValue">ASCII: {{ ascii(latestValue.hex) }}</p><button v-if="latestValue" class="copy" @click="copy(latestValue.hex)">Скопировать HEX</button><p v-else class="muted">Данные появятся после чтения или подписки.</p></section>
    <section class="history"><h2>История значений</h2><article v-for="(event, index) in events" :key="`${event.timestamp}-${index}`" class="history-item"><time>{{ timestamp(event.timestamp) }}</time><strong>{{ event.type === 'notification' ? 'RX' : event.type }}</strong><p v-if="event.hex">{{ event.length }} bytes · {{ event.hex }}</p><p v-if="event.error" class="error">{{ event.error }}</p></article><p v-if="!events.length" class="muted">Событий пока нет.</p></section>
    <footer>Исходные байты отображаются без попытки интерпретировать протокол.</footer>
  </main>
</template>

<style scoped>
.page-shell{max-width:760px;margin:auto;padding:20px 20px 40px;color:#182538}.topbar{display:flex;justify-content:space-between}.topbar a{color:#315d8c;text-decoration:none}.intro{margin:34px 0 20px}.eyebrow{font-size:11px;font-weight:700;letter-spacing:.15em;color:#567391;margin:0 0 8px}h1{font-size:29px;margin:0 0 8px;overflow-wrap:anywhere}.intro p:last-child{font-size:12px;color:#718094;overflow-wrap:anywhere}.data-card,.history{padding:16px;border:1px solid #e1e7ee;border-radius:15px;margin:14px 0}.data-card{display:grid;gap:8px}.data-card>span,.muted,footer{font-size:12px;color:#718094}.data-card strong{font-size:12px;overflow-wrap:anywhere}.properties{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}.properties span{font-size:10px;background:#edf3f8;border-radius:6px;padding:5px 8px;color:#40566c}.controls{display:flex;gap:9px;flex-wrap:wrap;margin:15px 0}.primary,.secondary{padding:11px 15px;border:0;border-radius:10px;font-weight:650;cursor:pointer}.primary{background:#173f69;color:white}.secondary{background:#eaf3fb;color:#204e7a}.read-only{align-self:center;color:#8b6666;font-size:12px}.data-card h2,.history h2{margin:0 0 5px;font-size:17px}.data-card p{margin:2px 0;color:#586b81;font-size:13px}.data-card pre{padding:14px;border-radius:10px;background:#f3f6f9;white-space:pre-wrap;word-break:break-all;font-family:ui-monospace,monospace;font-size:16px;letter-spacing:.05em}.copy{justify-self:start;border:0;background:transparent;color:#315d8c;padding:3px;cursor:pointer}.history-item{padding:12px 0;border-top:1px solid #edf0f4;display:grid;gap:6px}.history-item time,.history-item p{font-size:12px;color:#718094;overflow-wrap:anywhere}.history-item strong{font-size:12px;color:#315d8c}.error{color:#a73535!important}footer{margin-top:24px}
</style>

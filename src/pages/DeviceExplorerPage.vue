<script setup lang="ts">
import { computed, inject, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { SESSION_KEY } from '../features/ble-explorer/session-key'
import { serializeDiagnosticEvents } from '../features/ble-explorer/diagnostic-export'
import { applegateHomeRunProfile, knownCharacteristicName, knownServiceName, shortUuid } from '../shared/ble/device-profile'

const providedSession = inject(SESSION_KEY)
const router = useRouter()
if (!providedSession) throw new Error('BLE session was not provided')
const session = providedSession
const profile = ref('')
const log = ref<HTMLElement | null>(null)
const filterKey = ref('')
const filteredEvents = computed(() => session.events.filter((event) => !filterKey.value || `${event.serviceUuid}/${event.characteristicUuid}` === filterKey.value))
const filterOptions = computed(() => session.services.flatMap((service) => service.characteristics.map((characteristic) => ({ key: key(service.uuid, characteristic.uuid), label: `${shortUuid(service.uuid)} / ${shortUuid(characteristic.uuid)}` }))))
watch(() => session.events.length, () => { if (log.value) log.value.scrollTop = 0 })
function key(service: string, characteristic: string) { return `${service.toLowerCase()}/${characteristic.toLowerCase()}` }
function inspector(service: string, characteristic: string) {
  void router.push({ path: '/inspector', query: { service, characteristic } })
}
function timestamp(value: string) { return new Intl.DateTimeFormat(undefined, { dateStyle: 'short', timeStyle: 'medium', fractionalSecondDigits: 3 }).format(new Date(value)) }
async function copy(value: string) { await navigator.clipboard.writeText(value) }
async function disconnect() { await session.disconnect(); await router.push('/devices') }
function exportJson() {
  const blob = new Blob([serializeDiagnosticEvents(session.events)], { type: 'application/json' })
  const file = new File([blob], `ble-diagnostics-${new Date().toISOString().replaceAll(':', '-')}.json`, { type: blob.type })
  if (navigator.canShare?.({ files: [file] }) && navigator.share) void navigator.share({ title: 'BLE diagnostics', files: [file] }).catch(() => undefined)
  else {
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = file.name; anchor.click()
    URL.revokeObjectURL(url)
  }
}
</script>

<template>
  <main class="page-shell">
    <header class="topbar"><RouterLink to="/devices">‹ Устройства</RouterLink><span>{{ session.status }}</span></header>
    <section class="intro"><p class="eyebrow">GATT EXPLORER</p><h1>{{ session.selectedDevice?.name || 'Устройство' }}</h1><p>Сеанс: {{ session.selectedDevice?.id }} · RSSI {{ session.selectedDevice?.rssi ?? '—' }} dBm</p></section>
    <div v-if="session.notice" class="notice">{{ session.notice }}</div>
    <div class="actions">
      <label class="profile-select">Профиль-подсказка
        <select v-model="profile"><option value="">Не выбран</option><option :value="applegateHomeRunProfile.id">APPLEGATE HOMERUN</option></select>
      </label>
      <button class="secondary danger" :disabled="session.status === 'disconnecting'" @click="disconnect">Отключить</button>
    </div>
    <aside v-if="profile" class="profile-card"><strong>{{ applegateHomeRunProfile.label }}</strong><span>FITSHOW · {{ applegateHomeRunProfile.module }} · HW {{ applegateHomeRunProfile.hardware }} · FW {{ applegateHomeRunProfile.firmware }}</span><small>Профиль служит подсказкой и не подтверждает модель устройства.</small></aside>
    <section v-for="service in session.services" :key="service.uuid" class="service-card">
      <header class="service-heading"><div><strong>{{ knownServiceName(service.uuid) || 'BLE service' }}</strong><span>{{ service.uuid }}</span></div><b>{{ service.characteristics.length }} характеристик</b></header>
      <article v-for="characteristic in service.characteristics" :key="characteristic.uuid" class="characteristic-row">
        <div class="char-main"><button class="uuid-link" @click="inspector(service.uuid, characteristic.uuid)">{{ knownCharacteristicName(characteristic.uuid) || 'Characteristic' }}</button><span>{{ characteristic.uuid }}</span><div class="properties"><span v-for="property in characteristic.properties" :key="property">{{ property === 'write' ? 'WRITE (disabled)' : property === 'writeWithoutResponse' ? 'WRITE NR (disabled)' : property.toUpperCase() }}</span></div><small v-if="characteristic.descriptors.length">Descriptors: {{ characteristic.descriptors.map((item) => item.uuid).join(', ') }}</small></div>
        <div class="char-actions">
          <button v-if="characteristic.properties.includes('read')" class="mini-button" @click="session.read(service.uuid, characteristic.uuid)">Read</button>
          <button v-if="characteristic.properties.includes('notify') || characteristic.properties.includes('indicate')" class="mini-button" @click="session.toggleSubscription(service.uuid, characteristic.uuid)">{{ session.isSubscribed(service.uuid, characteristic.uuid) ? 'Unsubscribe' : 'Subscribe' }}</button>
          <button class="mini-button subtle" @click="inspector(service.uuid, characteristic.uuid)">Данные</button>
        </div>
      </article>
    </section>
    <section class="log-section">
      <div class="log-header"><div><h2>Raw event log</h2><span>{{ session.events.length }} / 500</span></div><div><button class="mini-button" @click="exportJson">Экспорт JSON</button><button class="mini-button subtle" @click="session.clearEvents()">Очистить</button></div></div>
      <select v-model="filterKey" class="filter"><option value="">Все события</option><option v-for="option in filterOptions" :key="option.key" :value="option.key">{{ option.label }}</option></select>
      <div ref="log" class="event-list" aria-live="polite">
        <article v-for="(event, index) in filteredEvents" :key="`${event.timestamp}-${index}`" class="event-card">
          <div class="event-meta"><time>{{ timestamp(event.timestamp) }}</time><strong>{{ event.direction ?? event.type }}</strong><span>{{ event.result }}</span></div>
          <p v-if="event.serviceUuid">Service: {{ event.serviceUuid }}<br>Characteristic: {{ event.characteristicUuid }}<br>Length: {{ event.length ?? '—' }} bytes</p>
          <pre v-if="event.hex">{{ event.hex }}</pre><p v-if="event.error" class="error">{{ event.error }}</p>
          <button v-if="event.hex" class="copy-button" @click="copy(event.hex)">Копировать HEX</button>
        </article>
      </div>
    </section>
    <footer>Explorer показывает исходные значения без интерпретации FitShow или FTMS. Команды записи недоступны.</footer>
  </main>
</template>

<style scoped>
.page-shell{max-width:900px;margin:auto;padding:20px 20px 44px;color:#182538}.topbar{display:flex;justify-content:space-between}.topbar a,.uuid-link{color:#315d8c;text-decoration:none}.intro{margin:34px 0 20px}.eyebrow{font-size:11px;font-weight:700;letter-spacing:.15em;color:#567391;margin:0 0 8px}h1{font-size:30px;margin:0 0 8px;overflow-wrap:anywhere}.intro p:last-child{font-size:12px;color:#718094;overflow-wrap:anywhere}.actions{display:flex;justify-content:space-between;align-items:end;gap:12px;margin:18px 0}.profile-select{display:grid;gap:6px;color:#607189;font-size:12px}.profile-select select,.filter{padding:9px 12px;border:1px solid #d8e0e9;border-radius:10px;background:white;color:#24374e}.secondary,.mini-button{border:0;border-radius:9px;padding:9px 12px;font-weight:600;cursor:pointer;background:#edf4fb;color:#204e7a}.danger{background:#fff0ef;color:#a33f3f}.profile-card,.notice{display:grid;gap:6px;padding:15px;margin-bottom:16px;border-radius:13px;background:#f0f6f3;color:#315b48;font-size:13px}.profile-card small{color:#60796d}.service-card,.log-section{border:1px solid #e1e7ee;border-radius:16px;background:white;margin:14px 0;overflow:hidden}.service-heading{display:flex;justify-content:space-between;gap:12px;padding:15px;background:#f8fafc}.service-heading div{display:grid;gap:5px}.service-heading span,.char-main>span,.char-main small{font-size:11px;color:#718094;overflow-wrap:anywhere}.service-heading b{font-size:11px;white-space:nowrap;color:#718094}.characteristic-row{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:14px 15px;border-top:1px solid #edf0f4}.char-main{display:grid;gap:6px;min-width:0}.uuid-link{font-weight:650;text-align:left;background:none;border:0;padding:0;cursor:pointer}.properties{display:flex;flex-wrap:wrap;gap:5px}.properties span{font-size:9px;border-radius:5px;background:#f0f3f7;padding:4px 6px;color:#53657a}.properties span:has(+ span){} .char-actions{display:flex;gap:5px;flex-wrap:wrap;justify-content:flex-end;flex:none}.mini-button{font-size:11px;padding:8px}.subtle{background:#f5f6f8;color:#526174}.log-section{padding:15px}.log-header{display:flex;justify-content:space-between;align-items:center;gap:10px}.log-header>div:last-child{display:flex;gap:6px}.log-header h2{margin:0 0 3px;font-size:18px}.log-header span{font-size:11px;color:#7a8798}.filter{margin:12px 0;width:100%}.event-list{max-height:420px;overflow:auto;display:grid;gap:8px}.event-card{padding:12px;border:1px solid #e8edf2;border-radius:11px;font-size:12px}.event-meta{display:flex;flex-wrap:wrap;gap:9px;align-items:center}.event-meta time{color:#6b798b}.event-meta strong{color:#315d8c}.event-card p{line-height:1.55;color:#617187;overflow-wrap:anywhere}.event-card pre{white-space:pre-wrap;word-break:break-all;font-family:ui-monospace,monospace;font-size:15px;letter-spacing:.05em}.copy-button{border:0;background:transparent;color:#315d8c;font-size:11px;padding:3px;cursor:pointer}.error{color:#aa3838}.notice{display:block}footer{margin-top:24px;color:#778393;font-size:12px}@media(max-width:600px){.characteristic-row{align-items:flex-start;flex-direction:column}.char-actions{justify-content:flex-start}.service-heading{align-items:flex-start}.service-heading b{white-space:normal}.log-header{align-items:flex-start;flex-direction:column}}
</style>

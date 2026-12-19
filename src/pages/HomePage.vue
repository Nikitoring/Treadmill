<script setup lang="ts">
import { inject, onMounted, ref } from 'vue'
import { SESSION_KEY } from '../features/ble-explorer/session-key'

const session = inject(SESSION_KEY)
const bluetoothStatus = ref<'checking' | 'available' | 'unavailable'>('checking')

onMounted(async () => {
  if (!session) throw new Error('BLE session was not provided')
  try { await session.checkBluetooth(); bluetoothStatus.value = session.bluetoothAvailable ? 'available' : 'unavailable' }
  catch { bluetoothStatus.value = 'unavailable' }
})
</script>

<template>
  <main class="home-page">
    <section class="status-card" aria-labelledby="page-title">
      <div class="brand-mark" aria-hidden="true">T</div>
      <p class="eyebrow">BLE DIAGNOSTICS</p>
      <h1 id="page-title">Treadmill</h1>
      <p class="description">Подключение и просмотр данных беговой дорожки</p>

      <div class="mode-pill">
        <span class="mode-dot" />
        {{ session?.mode === 'mock' ? 'Mock режим' : session?.mode === 'web' ? 'Web Bluetooth' : 'Нативный BLE' }}
      </div>

      <div class="bluetooth-status" role="status" aria-live="polite">
        <span class="bluetooth-icon" aria-hidden="true">ᛒ</span>
        <div>
          <strong>Bluetooth</strong>
          <p v-if="bluetoothStatus === 'checking'">Проверка…</p>
          <p v-else-if="bluetoothStatus === 'available'">
            {{ session?.mode === 'mock' ? 'Mock транспорт · физические устройства не используются' : session?.mode === 'web' ? 'Web Bluetooth готов; доступ разрешается при выборе устройства' : 'Bluetooth готов к подключению' }}
          </p>
          <p v-else>Недоступен</p>
        </div>
        <span class="status-indicator" :class="bluetoothStatus" />
      </div>

      <p class="safety-note">
        Команды управления отключены. Приложение не взаимодействует с двигателем.
      </p>
      <p v-if="session?.notice" class="safety-note">{{ session.notice }}</p>
      <RouterLink class="open-explorer" to="/devices">Открыть BLE Explorer →</RouterLink>
    </section>
  </main>
</template>

<style scoped>
.home-page {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 24px;
  background: #f3f5f8;
  color: #17212f;
}
.status-card {
  width: min(100%, 480px);
  padding: clamp(28px, 8vw, 48px);
  border: 1px solid #e4e8ee;
  border-radius: 24px;
  background: #fff;
  box-shadow: 0 20px 60px #25354a12;
}
.brand-mark {
  display: grid;
  width: 52px;
  height: 52px;
  place-items: center;
  border-radius: 16px;
  background: #153b65;
  color: white;
  font-size: 26px;
  font-weight: 700;
}
.eyebrow {
  margin: 30px 0 8px;
  color: #57718e;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.14em;
}
h1 {
  margin: 0;
  font-size: clamp(34px, 8vw, 44px);
  letter-spacing: -0.04em;
}
.description {
  margin: 10px 0 28px;
  color: #647184;
  line-height: 1.5;
}
.mode-pill {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  padding: 9px 13px;
  border-radius: 999px;
  background: #edf5ff;
  color: #25578d;
  font-size: 13px;
  font-weight: 600;
}
.mode-dot,
.status-indicator {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #4a9b70;
}
.bluetooth-status {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-top: 28px;
  padding: 18px 0;
  border-top: 1px solid #edf0f4;
  border-bottom: 1px solid #edf0f4;
}
.bluetooth-icon {
  display: grid;
  width: 40px;
  height: 40px;
  place-items: center;
  border-radius: 12px;
  background: #f1f5fa;
  color: #315d8c;
  font-size: 22px;
}
.bluetooth-status strong {
  font-size: 14px;
}
.bluetooth-status p {
  margin: 4px 0 0;
  color: #718094;
  font-size: 12px;
  line-height: 1.45;
}
.status-indicator {
  margin-left: auto;
  flex: 0 0 auto;
}
.status-indicator.checking {
  background: #d7a43c;
}
.status-indicator.unavailable {
  background: #b94a48;
}
.safety-note {
  margin: 22px 0 0;
  color: #778393;
  font-size: 12px;
  line-height: 1.5;
}
.open-explorer{display:inline-block;margin-top:18px;color:#245889;font-weight:650;text-decoration:none}
</style>

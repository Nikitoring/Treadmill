<script setup lang="ts">
import { provide, reactive } from 'vue'
import { BleSession } from './features/ble-explorer/ble-session'
import { SESSION_KEY } from './features/ble-explorer/session-key'
import { createTransport } from './app/create-ble-transport'

const { transport, notice } = createTransport()
const session = reactive(new BleSession(transport, notice))
provide(SESSION_KEY, session)
</script>

<template>
  <router-view />
</template>

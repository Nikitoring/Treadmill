<script setup lang="ts">
import { provide } from 'vue'
import { MockBleTransport } from './shared/ble/mock-ble-transport'
import { BLE_TRANSPORT_KEY } from './shared/ble/ble-transport-key'

provide(BLE_TRANSPORT_KEY, new MockBleTransport())
</script>

<template>
  <router-view />
</template>

import type { InjectionKey } from 'vue'
import type { BleTransport } from './ble-transport'

export const BLE_TRANSPORT_KEY: InjectionKey<BleTransport> = Symbol('BleTransport')

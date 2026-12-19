import { CapacitorBleTransport } from '../../src-capacitor/ble-capacitor-transport'
import { isNativePlatform } from '../../src-capacitor/capacitor-platform'
import { MockBleTransport } from '../shared/ble/mock-ble-transport'
import { WebBleTransport, webBluetoothUnavailableReason } from '../shared/ble/web-ble-transport'
import type { BleTransport } from '../shared/ble/ble-transport'

export function createTransport(): { transport: BleTransport; notice: string } {
  if (new URLSearchParams(window.location.search).get('ble') === 'mock') return { transport: new MockBleTransport(), notice: 'Mock BLE принудительно включён для разработки.' }
  if (isNativePlatform()) return { transport: new CapacitorBleTransport(), notice: '' }
  const reason = webBluetoothUnavailableReason()
  if (reason) return { transport: new MockBleTransport(), notice: `${reason} Приложение продолжает работу в mock режиме.` }
  return { transport: new WebBleTransport(), notice: 'Web Bluetooth: выбор устройства откроется в системном диалоге Chromium.' }
}

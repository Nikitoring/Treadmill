import { describe, expect, it } from 'vitest'
import { WebBleTransport, webBluetoothUnavailableReason } from './web-ble-transport'

describe('WebBleTransport availability', () => {
  it('explains why Web Bluetooth is unavailable outside a secure browser context', async () => {
    expect(webBluetoothUnavailableReason()).toMatch(/только в браузере|HTTPS или localhost/i)
    await expect(new WebBleTransport().getStatus()).resolves.toBe('unavailable')
  })
})

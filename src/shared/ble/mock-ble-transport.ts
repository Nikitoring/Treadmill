import type { BleTransport } from './ble-transport'

export class MockBleTransport implements BleTransport {
  readonly mode = 'mock' as const

  async getStatus(): Promise<'available' | 'unavailable'> {
    return 'available'
  }
}

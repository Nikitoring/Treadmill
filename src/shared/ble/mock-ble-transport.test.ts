import { describe, expect, it } from 'vitest'
import { MockBleTransport } from './mock-ble-transport'

describe('MockBleTransport', () => {
  it('reports mock mode and a simulated available Bluetooth status', async () => {
    const transport = new MockBleTransport()

    expect(transport.mode).toBe('mock')
    await expect(transport.getStatus()).resolves.toBe('available')
  })
})

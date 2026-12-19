import { describe, expect, it } from 'vitest'
import type { BleDevice, BleService, BleTransport } from '../../shared/ble/ble-transport'
import { BleSession } from './ble-session'

const device: BleDevice = { id: 'temporary-device-id', name: 'Test device', services: [] }

function makeTransport(): BleTransport & { emit: (device: BleDevice) => void; disconnectCallback: () => void } {
  let onDevice: ((device: BleDevice) => void) | undefined
  let onDisconnect = () => {}
  const services: BleService[] = [{ uuid: 'service-1', characteristics: [{ uuid: 'char-1', properties: ['read', 'notify'], descriptors: [] }] }]
  return {
    mode: 'mock',
    emit: (item) => onDevice?.(item),
    disconnectCallback: () => onDisconnect(),
    async getStatus() { return 'available' },
    async startScan(callback) { onDevice = callback },
    async stopScan() {},
    async connect(_id, callback) { onDisconnect = callback },
    async disconnect() {},
    async getServices() { return services },
    async read() { throw new Error('read timed out') },
    async subscribe() { return async () => {} }
  }
}

describe('BleSession', () => {
  it('updates existing scan results instead of adding duplicate devices', async () => {
    const transport = makeTransport()
    const session = new BleSession(transport)
    await session.startScan()
    transport.emit({ ...device, rssi: -60 })
    transport.emit({ ...device, rssi: -42 })
    expect(session.devices).toHaveLength(1)
    expect(session.devices[0]?.rssi).toBe(-42)
  })

  it('records a read timeout as an error without throwing into the view', async () => {
    const session = new BleSession(makeTransport())
    await session.connect(device)
    await session.read('service-1', 'char-1')
    expect(session.events[0]).toMatchObject({ type: 'read', result: 'Ошибка чтения', error: 'read timed out' })
  })

  it('clears the active device and services after an unexpected disconnect', async () => {
    const transport = makeTransport()
    const session = new BleSession(transport)
    await session.connect(device)
    transport.disconnectCallback()
    await Promise.resolve()
    expect(session.selectedDevice).toBeNull()
    expect(session.services).toEqual([])
    expect(session.status).toBe('disconnected')
  })
})

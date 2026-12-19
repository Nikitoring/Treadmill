import type { BleDevice, BleService, BleTransport } from './ble-transport'

const demoDevice: BleDevice = {
  id: 'mock-device-1',
  name: 'RZ_TreadMill (demo)',
  rssi: -54,
  services: ['0000180a-0000-1000-8000-00805f9b34fb', '00001826-0000-1000-8000-00805f9b34fb', '0000fff0-0000-1000-8000-00805f9b34fb']
}

const demoServices: BleService[] = [
  { uuid: '0000180a-0000-1000-8000-00805f9b34fb', characteristics: [{ uuid: '00002a29-0000-1000-8000-00805f9b34fb', properties: ['read'], descriptors: [] }] },
  { uuid: '00001826-0000-1000-8000-00805f9b34fb', characteristics: [{ uuid: '00002acc-0000-1000-8000-00805f9b34fb', properties: ['read'], descriptors: [] }, { uuid: '00002acd-0000-1000-8000-00805f9b34fb', properties: ['notify'], descriptors: [{ uuid: '00002902-0000-1000-8000-00805f9b34fb' }] }, { uuid: '00002ada-0000-1000-8000-00805f9b34fb', properties: ['indicate'], descriptors: [{ uuid: '00002902-0000-1000-8000-00805f9b34fb' }] }] },
  { uuid: '0000fff0-0000-1000-8000-00805f9b34fb', characteristics: [{ uuid: '0000fff1-0000-1000-8000-00805f9b34fb', properties: ['notify'], descriptors: [] }, { uuid: '0000fff2-0000-1000-8000-00805f9b34fb', properties: ['write'], descriptors: [] }] }
]

export class MockBleTransport implements BleTransport {
  readonly mode = 'mock' as const
  private scanTimer: ReturnType<typeof setInterval> | undefined
  private listeners = new Set<() => void>()
  private notificationTimers = new Set<ReturnType<typeof setInterval>>()

  async getStatus() { return 'available' as const }
  async startScan(onDevice: (device: BleDevice) => void): Promise<void> {
    await this.stopScan()
    onDevice(demoDevice)
    this.scanTimer = setInterval(() => onDevice({ ...demoDevice, rssi: -48 - Math.floor(Math.random() * 20) }), 1800)
  }
  async stopScan(): Promise<void> {
    if (this.scanTimer) clearInterval(this.scanTimer)
    this.scanTimer = undefined
  }
  async connect(_deviceId: string, onDisconnect: () => void): Promise<void> { void _deviceId; this.listeners.add(onDisconnect) }
  async disconnect(_deviceId: string): Promise<void> {
    void _deviceId
    this.listeners.clear()
    for (const timer of this.notificationTimers) clearInterval(timer)
    this.notificationTimers.clear()
  }
  async getServices(_deviceId: string): Promise<BleService[]> {
    void _deviceId
    return demoServices.map((service) => ({ ...service, characteristics: service.characteristics.map((characteristic) => ({ ...characteristic, properties: [...characteristic.properties], descriptors: characteristic.descriptors.map((descriptor) => ({ ...descriptor })) })) }))
  }
  async read(_deviceId: string, _service: string, characteristic: string): Promise<Uint8Array> {
    void _deviceId
    if (characteristic.includes('2acc')) return Uint8Array.from([0x5c, 0x16, 0, 0, 3, 0, 0, 0])
    return Uint8Array.from([0x01, 0x01])
  }
  async subscribe(_deviceId: string, service: string, characteristic: string, listener: (value: Uint8Array) => void): Promise<() => Promise<void>> {
    void _deviceId
    void characteristic
    const timer = setInterval(() => {
      const value = service.includes('fff0') ? Uint8Array.from([0xfd, 0x05, 0xa1, 0, 0, 0xa6, 0xfe]) : Uint8Array.from([0x00, 0x00, Math.floor(Math.random() * 4), 0x00])
      listener(value)
    }, 1400)
    this.notificationTimers.add(timer)
    return async () => { clearInterval(timer); this.notificationTimers.delete(timer) }
  }
}

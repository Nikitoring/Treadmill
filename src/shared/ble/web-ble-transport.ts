import type { BleDevice, BleProperty, BleService, BleTransport } from './ble-transport'

interface WebCharacteristic {
  uuid: string
  properties: Record<BleProperty, boolean>
  value?: DataView | null
  addEventListener(type: 'characteristicvaluechanged', listener: (event: Event) => void): void
  removeEventListener(type: 'characteristicvaluechanged', listener: (event: Event) => void): void
  startNotifications(): Promise<WebCharacteristic>
  stopNotifications(): Promise<WebCharacteristic>
  readValue(): Promise<DataView>
  getDescriptors(): Promise<Array<{ uuid: string }>>
}
interface WebService { uuid: string; getCharacteristics(): Promise<WebCharacteristic[]> }
interface WebServer {
  connected: boolean
  connect(): Promise<WebServer>
  disconnect(): void
  getPrimaryServices(): Promise<WebService[]>
  getPrimaryService(uuid: string): Promise<WebService>
}
interface WebDevice {
  id: string
  name?: string | null
  gatt?: WebServer | null
  addEventListener(type: 'gattserverdisconnected', listener: () => void): void
  removeEventListener(type: 'gattserverdisconnected', listener: () => void): void
  watchAdvertisements?: () => Promise<void>
}
interface WebBluetoothNavigator {
  bluetooth?: {
    requestDevice(options: { acceptAllDevices: true; optionalServices: string[] }): Promise<WebDevice>
  }
}

const optionalServices = [0x180a, 0x1826, 0xfff0].map((id) => `0000${id.toString(16).padStart(4, '0')}-0000-1000-8000-00805f9b34fb`)
const operationTimeout = 10000

function withTimeout<T>(operation: Promise<T>, name: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout>
  return Promise.race([operation, new Promise<T>((_, reject) => { timer = setTimeout(() => reject(new Error(`${name} timed out after ${operationTimeout} ms`)), operationTimeout) })]).finally(() => clearTimeout(timer))
}

export function webBluetoothUnavailableReason(): string | undefined {
  if (typeof navigator === 'undefined') return 'BLE доступен только в браузере с Web Bluetooth.'
  if (typeof window === 'undefined' || !window.isSecureContext) return 'Web Bluetooth требует HTTPS или localhost.'
  if (!('bluetooth' in navigator) || !(navigator as unknown as WebBluetoothNavigator).bluetooth) return 'Web Bluetooth недоступен в этом браузере. Нужен Chromium с включённым Web Bluetooth.'
  return undefined
}

export class WebBleTransport implements BleTransport {
  readonly mode = 'web' as const
  private readonly devices = new Map<string, WebDevice>()
  private readonly characteristics = new Map<string, WebCharacteristic>()
  private readonly subscriptions = new Map<string, () => Promise<void>>()
  private readonly pendingSubscriptions = new Set<string>()
  private readonly disconnectListeners = new Map<string, () => void>()
  private scanCancelled = false

  async getStatus() { return webBluetoothUnavailableReason() ? 'unavailable' as const : 'available' as const }

  async startScan(onDevice: (device: BleDevice) => void): Promise<void> {
    const reason = webBluetoothUnavailableReason()
    if (reason) throw new Error(reason)
    this.scanCancelled = false
    const chooser = (navigator as unknown as WebBluetoothNavigator).bluetooth
    if (!chooser) throw new Error('Web Bluetooth API не найден')
    const device = await chooser.requestDevice({ acceptAllDevices: true, optionalServices })
    if (this.scanCancelled) return
    this.devices.set(device.id, device)
    onDevice({ id: device.id, name: device.name ?? 'Неизвестное устройство', services: [] })
  }

  async stopScan(): Promise<void> { this.scanCancelled = true }

  async connect(deviceId: string, onDisconnect: () => void): Promise<void> {
    const device = this.devices.get(deviceId)
    if (!device?.gatt) throw new Error('Устройство не выбрано через системный диалог')
    await withTimeout(device.gatt.connect(), 'GATT connect')
    const listener = () => { this.disconnectListeners.delete(deviceId); onDisconnect() }
    this.disconnectListeners.set(deviceId, listener)
    device.addEventListener('gattserverdisconnected', listener)
  }

  async disconnect(deviceId: string): Promise<void> {
    await this.clearSubscriptions(deviceId)
    const device = this.devices.get(deviceId)
    const listener = this.disconnectListeners.get(deviceId)
    if (device && listener) device.removeEventListener('gattserverdisconnected', listener)
    this.disconnectListeners.delete(deviceId)
    if (device?.gatt?.connected) device.gatt.disconnect()
    this.characteristics.clear()
  }

  async getServices(deviceId: string): Promise<BleService[]> {
    const server = this.devices.get(deviceId)?.gatt
    if (!server?.connected) throw new Error('GATT соединение потеряно')
    const services = await withTimeout(server.getPrimaryServices(), 'GATT service discovery')
    const result: BleService[] = []
    this.characteristics.clear()
    for (const service of services) {
      const characteristics = await withTimeout(service.getCharacteristics(), 'GATT characteristic discovery')
      const mapped = []
      for (const characteristic of characteristics) {
        const key = `${service.uuid.toLowerCase()}/${characteristic.uuid.toLowerCase()}`
        this.characteristics.set(key, characteristic)
        const properties: BleProperty[] = []
        for (const property of ['read', 'write', 'writeWithoutResponse', 'notify', 'indicate'] as const) {
          if (characteristic.properties[property]) properties.push(property)
        }
        const descriptors = await withTimeout(characteristic.getDescriptors(), 'GATT descriptor discovery')
        mapped.push({ uuid: characteristic.uuid, properties, descriptors: descriptors.map(({ uuid }) => ({ uuid })) })
      }
      result.push({ uuid: service.uuid, characteristics: mapped })
    }
    return result
  }

  async read(_deviceId: string, service: string, characteristic: string): Promise<Uint8Array> {
    void _deviceId
    return this.toBytes(await withTimeout(this.getCharacteristic(service, characteristic).readValue(), 'GATT read'))
  }

  async subscribe(_deviceId: string, service: string, characteristic: string, listener: (value: Uint8Array) => void): Promise<() => Promise<void>> {
    const key = `${service.toLowerCase()}/${characteristic.toLowerCase()}`
    if (this.subscriptions.has(key) || this.pendingSubscriptions.has(key)) throw new Error('Подписка на характеристику уже активна')
    this.pendingSubscriptions.add(key)
    const item = this.getCharacteristic(service, characteristic)
    const onValue = () => { if (item.value) listener(this.toBytes(item.value)) }
    try { await withTimeout(item.startNotifications(), 'GATT subscription') }
    catch (error) { this.pendingSubscriptions.delete(key); throw error }
    item.addEventListener('characteristicvaluechanged', onValue)
    let active = true
    const unsubscribe = async () => {
      if (!active) return
      active = false
      item.removeEventListener('characteristicvaluechanged', onValue)
      this.subscriptions.delete(key)
      await item.stopNotifications()
    }
    this.pendingSubscriptions.delete(key)
    this.subscriptions.set(key, unsubscribe)
    return unsubscribe
  }

  private getCharacteristic(service: string, characteristic: string): WebCharacteristic {
    const result = this.characteristics.get(`${service.toLowerCase()}/${characteristic.toLowerCase()}`)
    if (!result) throw new Error('Характеристика не найдена в GATT discovery')
    return result
  }

  private toBytes(value: DataView): Uint8Array {
    return new Uint8Array(value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength))
  }

  private async clearSubscriptions(_deviceId: string): Promise<void> {
    void _deviceId
    const results = await Promise.allSettled([...this.subscriptions.values()].map((unsubscribe) => unsubscribe()))
    const failed = results.find((result): result is PromiseRejectedResult => result.status === 'rejected')
    if (failed) throw failed.reason
  }
}

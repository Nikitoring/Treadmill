import { BleClient } from '@capacitor-community/bluetooth-le'
import type { BleDevice as PluginDevice, BleService as PluginService } from '@capacitor-community/bluetooth-le'
import type { BleDevice, BleProperty, BleService, BleTransport } from '../src/shared/ble/ble-transport'

const timeout = { timeout: 10000 }

function toService(service: PluginService): BleService {
  return {
    uuid: service.uuid,
    characteristics: service.characteristics.map((characteristic) => {
      const properties: BleProperty[] = []
      if (characteristic.properties.read) properties.push('read')
      if (characteristic.properties.write) properties.push('write')
      if (characteristic.properties.writeWithoutResponse) properties.push('writeWithoutResponse')
      if (characteristic.properties.notify) properties.push('notify')
      if (characteristic.properties.indicate) properties.push('indicate')
      return {
        uuid: characteristic.uuid,
        properties,
        descriptors: characteristic.descriptors.map(({ uuid }) => ({ uuid }))
      }
    })
  }
}

function toDevice(device: PluginDevice, rssi?: number, services?: string[]): BleDevice {
  return { id: device.deviceId, name: device.name ?? 'Unknown device', ...(rssi === undefined ? {} : { rssi }), services: services ?? device.uuids ?? [] }
}

export class CapacitorBleTransport implements BleTransport {
  readonly mode = 'native' as const
  private initialized = false
  private scanning = false
  private readonly subscriptions = new Map<string, () => Promise<void>>()
  private readonly pendingSubscriptions = new Set<string>()
  private readonly expectedDisconnections = new Set<string>()

  async getStatus() {
    try {
      if (!this.initialized) {
        await BleClient.initialize()
        this.initialized = true
      }
      return (await BleClient.isEnabled()) ? 'available' as const : 'unavailable' as const
    } catch (error) {
      throw new Error(`Bluetooth initialization failed: ${error instanceof Error ? error.message : String(error)}`, { cause: error })
    }
  }

  async startScan(onDevice: (device: BleDevice) => void): Promise<void> {
    await this.getStatus()
    if (this.scanning) return
    await BleClient.requestLEScan({ allowDuplicates: true }, (result) => {
      onDevice(toDevice(result.device, result.rssi, result.uuids))
    })
    this.scanning = true
  }

  async stopScan(): Promise<void> {
    if (!this.scanning) return
    try { await BleClient.stopLEScan() } finally { this.scanning = false }
  }

  async connect(deviceId: string, onDisconnect: () => void): Promise<void> {
    await this.stopScan()
    await BleClient.connect(deviceId, () => {
      if (this.expectedDisconnections.delete(deviceId)) return
      void this.clearSubscriptions(deviceId).finally(onDisconnect)
    }, timeout)
  }

  async disconnect(deviceId: string): Promise<void> {
    let failure: unknown
    try { await this.clearSubscriptions(deviceId) } catch (error) { failure = error }
    this.expectedDisconnections.add(deviceId)
    try { await BleClient.disconnect(deviceId) } catch (error) { failure ??= error }
    finally { setTimeout(() => this.expectedDisconnections.delete(deviceId), 1000) }
    if (failure) throw failure
  }

  async getServices(deviceId: string): Promise<BleService[]> {
    return (await BleClient.getServices(deviceId)).map(toService)
  }

  async read(deviceId: string, service: string, characteristic: string): Promise<Uint8Array> {
    const view = await BleClient.read(deviceId, service, characteristic, timeout)
    return new Uint8Array(view.buffer.slice(view.byteOffset, view.byteOffset + view.byteLength))
  }

  async subscribe(deviceId: string, service: string, characteristic: string, listener: (value: Uint8Array) => void): Promise<() => Promise<void>> {
    const key = `${deviceId}:${service.toLowerCase()}/${characteristic.toLowerCase()}`
    if (this.subscriptions.has(key) || this.pendingSubscriptions.has(key)) throw new Error('Already subscribed to this characteristic')
    this.pendingSubscriptions.add(key)
    let active = true
    try {
      await BleClient.startNotifications(deviceId, service, characteristic, (view) => {
        if (active) listener(new Uint8Array(view.buffer.slice(view.byteOffset, view.byteOffset + view.byteLength)))
      }, timeout)
    } catch (error) {
      this.pendingSubscriptions.delete(key)
      throw error
    }
    const unsubscribe = async () => {
      if (!active) return
      active = false
      this.subscriptions.delete(key)
      await BleClient.stopNotifications(deviceId, service, characteristic)
    }
    this.pendingSubscriptions.delete(key)
    this.subscriptions.set(key, unsubscribe)
    return unsubscribe
  }

  private async clearSubscriptions(deviceId: string): Promise<void> {
    const entries = [...this.subscriptions.entries()].filter(([key]) => key.startsWith(`${deviceId}:`))
    const results = await Promise.allSettled(entries.map(([, unsubscribe]) => unsubscribe()))
    const failed = results.find((result): result is PromiseRejectedResult => result.status === 'rejected')
    if (failed) throw failed.reason
  }
}


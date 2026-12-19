export type BleConnectionStatus = 'available' | 'unavailable'
export type BleProperty = 'read' | 'write' | 'writeWithoutResponse' | 'notify' | 'indicate'

export interface BleDevice {
  id: string
  name: string
  rssi?: number
  services: string[]
  lastSeenAt?: string
}

export interface BleDescriptor {
  uuid: string
}

export interface BleCharacteristic {
  uuid: string
  properties: BleProperty[]
  descriptors: BleDescriptor[]
}

export interface BleService {
  uuid: string
  characteristics: BleCharacteristic[]
}

export interface BleTransport {
  readonly mode: 'mock' | 'native' | 'web'
  getStatus(): Promise<BleConnectionStatus>
  startScan(onDevice: (device: BleDevice) => void): Promise<void>
  stopScan(): Promise<void>
  connect(deviceId: string, onDisconnect: () => void): Promise<void>
  disconnect(deviceId: string): Promise<void>
  getServices(deviceId: string): Promise<BleService[]>
  read(deviceId: string, service: string, characteristic: string): Promise<Uint8Array>
  subscribe(
    deviceId: string,
    service: string,
    characteristic: string,
    listener: (value: Uint8Array) => void
  ): Promise<() => Promise<void>>
}

export function characteristicKey(service: string, characteristic: string): string {
  return `${service.toLowerCase()}/${characteristic.toLowerCase()}`
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

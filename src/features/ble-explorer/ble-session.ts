import { characteristicKey, errorMessage, type BleDevice, type BleService, type BleTransport } from '../../shared/ble/ble-transport'
import { MockBleTransport } from '../../shared/ble/mock-ble-transport'

export type SessionStatus = 'disconnected' | 'scanning' | 'connecting' | 'connected' | 'disconnecting' | 'error'
export type DiagnosticType = 'scan' | 'connect' | 'disconnect' | 'read' | 'subscribe' | 'unsubscribe' | 'notification'
export interface DiagnosticEvent {
  timestamp: string
  type: DiagnosticType
  direction?: 'RX'
  serviceUuid?: string
  characteristicUuid?: string
  hex?: string
  length?: number
  result: string
  error?: string
}

const MAX_EVENTS = 500
const hexOf = (value: Uint8Array) => [...value].map((byte) => byte.toString(16).padStart(2, '0')).join(' ').toUpperCase()

export class BleSession {
  status: SessionStatus = 'disconnected'
  bluetoothAvailable = false
  devices: BleDevice[] = []
  selectedDevice: BleDevice | null = null
  services: BleService[] = []
  events: DiagnosticEvent[] = []
  error = ''
  notice = ''
  private readonly subscriptions = new Map<string, () => Promise<void>>()
  private readonly pendingSubscriptions = new Set<string>()
  private readonly subscriptionOperations = new Set<Promise<void>>()
  private operation: Promise<void> | null = null

  constructor(private transport: BleTransport, notice = '') { this.notice = notice }

  get mode() { return this.transport.mode }

  async useMockMode(): Promise<void> {
    if (this.transport.mode !== 'web' || this.selectedDevice || this.operation) return
    try { await this.transport.stopScan() } catch { /* browser scan may already have ended */ }
    this.transport = new MockBleTransport()
    this.notice = 'Web Bluetooth недоступен или не подключается. Работа продолжена в mock режиме.'
    this.error = ''
    this.status = 'disconnected'
    this.devices = []
    this.record({ type: 'scan', result: 'Переключено в mock режим' })
  }

  async checkBluetooth(): Promise<void> {
    this.bluetoothAvailable = (await this.transport.getStatus()) === 'available'
  }

  async startScan(): Promise<void> {
    if (this.status === 'connecting' || this.status === 'connected' || this.status === 'disconnecting') return
    this.error = ''
    try {
      await this.checkBluetooth()
      if (!this.bluetoothAvailable) throw new Error('Bluetooth is выключен или недоступен')
      this.status = 'scanning'
      await this.transport.startScan((device) => {
        const index = this.devices.findIndex((entry) => entry.id === device.id)
        const updated = { ...device, lastSeenAt: new Date().toISOString() }
        if (index < 0) {
          this.devices.unshift(updated)
          this.record({ type: 'scan', result: 'Устройство обнаружено' })
        } else this.devices[index] = { ...this.devices[index]!, ...updated }
      })
    } catch (error) {
      this.fail('scan', error)
    }
  }

  async stopScan(): Promise<void> {
    if (this.status !== 'scanning') return
    try {
      await this.transport.stopScan()
      this.status = 'disconnected'
    } catch (error) { this.fail('scan', error) }
  }

  async connect(device: BleDevice): Promise<void> {
    if (this.operation || this.selectedDevice || !['disconnected', 'scanning', 'error'].includes(this.status)) return
    this.operation = (async () => {
      this.error = ''
      this.status = 'connecting'
      let disconnectedDuringConnect = false
      try {
        await this.transport.connect(device.id, () => { disconnectedDuringConnect = true; void this.handleUnexpectedDisconnect() })
        if (disconnectedDuringConnect) throw new Error('Соединение потеряно во время подключения')
        this.selectedDevice = device
        this.services = await this.transport.getServices(device.id)
        if (disconnectedDuringConnect) throw new Error('Соединение потеряно во время обнаружения GATT')
        this.status = 'connected'
        this.record({ type: 'connect', result: 'GATT обнаружен' })
      } catch (error) {
        try { await this.transport.disconnect(device.id) } catch { /* preserve the original connection error */ }
        this.selectedDevice = null
        this.services = []
        this.fail('connect', error)
      }
    })()
    await this.operation
    this.operation = null
  }

  async disconnect(): Promise<void> {
    if (this.operation || !this.selectedDevice || !['connected', 'error'].includes(this.status)) return
    const device = this.selectedDevice
    this.operation = (async () => {
      this.status = 'disconnecting'
      const failures: string[] = []
      await Promise.allSettled([...this.subscriptionOperations])
      for (const [key, unsubscribe] of [...this.subscriptions]) {
        try { await unsubscribe(); this.subscriptions.delete(key) } catch (error) { failures.push(errorMessage(error)) }
      }
      try { await this.transport.disconnect(device.id) } catch (error) { failures.push(errorMessage(error)) }
      this.selectedDevice = null
      this.services = []
      this.status = failures.length ? 'error' : 'disconnected'
      this.error = failures.join('; ')
      this.record({ type: 'disconnect', result: failures.length ? 'Ошибка отключения' : 'Отключено', ...(this.error ? { error: this.error } : {}) })
    })()
    await this.operation
    this.operation = null
  }

  async read(service: string, characteristic: string): Promise<void> {
    const device = this.selectedDevice
    if (!device || this.status !== 'connected') return
    try {
      const value = await this.transport.read(device.id, service, characteristic)
      this.record({ type: 'read', direction: 'RX', serviceUuid: service, characteristicUuid: characteristic, hex: hexOf(value), length: value.length, result: 'Прочитано' })
    } catch (error) {
      this.record({ type: 'read', serviceUuid: service, characteristicUuid: characteristic, result: 'Ошибка чтения', error: errorMessage(error) })
    }
  }

  async toggleSubscription(service: string, characteristic: string): Promise<void> {
    const device = this.selectedDevice
    if (!device || this.status !== 'connected') return
    const key = characteristicKey(service, characteristic)
    if (this.pendingSubscriptions.has(key)) return
    this.pendingSubscriptions.add(key)
    const operation = this.applySubscription(device, service, characteristic, key)
    this.subscriptionOperations.add(operation)
    try { await operation } finally {
      this.pendingSubscriptions.delete(key)
      this.subscriptionOperations.delete(operation)
    }
  }

  private async applySubscription(device: BleDevice, service: string, characteristic: string, key: string): Promise<void> {
    const current = this.subscriptions.get(key)
    try {
      if (current) {
        await current()
        this.subscriptions.delete(key)
        this.record({ type: 'unsubscribe', serviceUuid: service, characteristicUuid: characteristic, result: 'Отписка выполнена' })
      } else {
        const unsubscribe = await this.transport.subscribe(device.id, service, characteristic, (value) => {
          this.record({ type: 'notification', direction: 'RX', serviceUuid: service, characteristicUuid: characteristic, hex: hexOf(value), length: value.length, result: 'Notification/Indication получен' })
        })
        if (this.selectedDevice?.id !== device.id || this.status !== 'connected') { await unsubscribe(); return }
        this.subscriptions.set(key, unsubscribe)
        this.record({ type: 'subscribe', serviceUuid: service, characteristicUuid: characteristic, result: 'Подписка активна' })
      }
    } catch (error) {
      this.record({ type: current ? 'unsubscribe' : 'subscribe', serviceUuid: service, characteristicUuid: characteristic, result: 'Ошибка операции', error: errorMessage(error) })
    }
  }

  isSubscribed(service: string, characteristic: string): boolean {
    return this.subscriptions.has(characteristicKey(service, characteristic))
  }

  clearEvents(): void { this.events = [] }

  private async handleUnexpectedDisconnect(): Promise<void> {
    if (!this.selectedDevice && this.status !== 'connecting') return
    this.status = 'disconnected'
    this.selectedDevice = null
    this.services = []
    await Promise.allSettled([...this.subscriptionOperations])
    for (const [, unsubscribe] of [...this.subscriptions]) { try { await unsubscribe() } catch { /* transport is already disconnected */ } }
    this.subscriptions.clear()
    this.record({ type: 'disconnect', result: 'Соединение потеряно' })
  }

  private fail(type: DiagnosticType, error: unknown): void {
    this.error = errorMessage(error)
    this.status = 'error'
    this.record({ type, result: 'Ошибка', error: this.error })
  }

  private record(event: Omit<DiagnosticEvent, 'timestamp'>): void {
    this.events.unshift({ ...event, timestamp: new Date().toISOString() })
    this.events = this.events.slice(0, MAX_EVENTS)
  }
}

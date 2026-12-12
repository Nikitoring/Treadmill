export interface BleTransport {
  readonly mode: 'mock' | 'native'
  getStatus(): Promise<'available' | 'unavailable'>
}

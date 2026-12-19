import { describe, expect, it } from 'vitest'
import type { DiagnosticEvent } from './ble-session'
import { serializeDiagnosticEvents } from './diagnostic-export'

describe('diagnostic export', () => {
  it('exports raw event fields without device identifiers', () => {
    const event = {
      timestamp: '2026-12-19T12:00:00.123Z', type: 'notification', direction: 'RX', serviceUuid: 'service',
      characteristicUuid: 'characteristic', hex: 'FD 05', length: 2, result: 'RX', deviceId: 'private-id'
    } as DiagnosticEvent & { deviceId: string }

    const json = serializeDiagnosticEvents([event], '2026-12-19T12:01:00.000Z')
    expect(json).toContain('"hex": "FD 05"')
    expect(json).not.toContain('private-id')
    expect(json).not.toContain('deviceId')
  })
})

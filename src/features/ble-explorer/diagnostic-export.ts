import type { DiagnosticEvent } from './ble-session'

export function serializeDiagnosticEvents(events: readonly DiagnosticEvent[], exportedAt = new Date().toISOString()): string {
  const safeEvents = events.map(({ timestamp, type, direction, serviceUuid, characteristicUuid, hex, length, result, error }) => ({
    timestamp, type, direction, serviceUuid, characteristicUuid, hex, length, result, error
  }))
  return JSON.stringify({ version: 1, exportedAt, events: safeEvents }, null, 2)
}

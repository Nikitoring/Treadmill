import type { InjectionKey, UnwrapNestedRefs } from 'vue'
import type { BleSession } from './ble-session'

export type ReactiveBleSession = UnwrapNestedRefs<BleSession>
export const SESSION_KEY: InjectionKey<ReactiveBleSession> = Symbol('BleSession')

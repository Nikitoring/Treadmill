# Architecture

## Принципы
Offline-first, один активный BLE-сеанс, явные возможности устройства, независимость протоколов от Vue и Capacitor. FSD: app → pages → widgets → features → entities → shared. Слои могут импортировать нижние, но не верхние; публичные API срезов через index.ts. Не создавать пустые слои ради структуры.

```text
src/
  app/                 # bootstrap, router, DI
  pages/               # devices, explorer, remote, history, settings
  widgets/             # dashboard, connection status
  features/            # connect-device, inspect-gatt, control-treadmill, record-workout
  entities/            # treadmill, workout (models, stores)
  shared/
    ble/               # transport interface, Capacitor adapter, mock
    protocols/         # ftms, fitshow, codecs, fixtures
    storage/           # repository adapters
    lib/               # clock, logging
src-capacitor/         # Quasar native wrapper
```

Composition root предоставляет `BleSession` через Vue DI. Контракт, Web Bluetooth транспорт и mock расположены в `src/shared/ble`; адаптер Capacitor находится в `src-capacitor/ble-capacitor-transport.ts`, где доступен локально установленный plugin. Vue страницы не обращаются к BLE API напрямую. В браузере Web Bluetooth chooser выбирает устройство по явному действию пользователя; при отсутствии API используется mock. Для разработки mock включается через `?ble=mock`. `org.example.treadmill` — временный application ID.

UI → BLE session/use case → BLE transport → device. Notifications/read results → bounded raw diagnostic log → UI/export. Парсеры FTMS/FitShow в Explorer не вызываются; байты остаются исходными. Composition root injects dependencies. Shared protocol modules не импортируют entities; контракты драйвера размещаются рядом с протоколами, entity адаптирует их к доменной модели.

## Контракты
```ts
interface BleDevice { id: string; name: string; rssi?: number; services: string[] }
interface BleService { uuid: string; characteristics: BleCharacteristic[] }
interface BleTransport {
  startScan(onDevice: (device: BleDevice) => void): Promise<void>;
  stopScan(): Promise<void>;
  connect(deviceId: string, onDisconnect: () => void): Promise<void>;
  disconnect(deviceId: string): Promise<void>;
  getServices(deviceId: string): Promise<BleService[]>;
  read(deviceId: string, service: string, characteristic: string): Promise<Uint8Array>;
  subscribe(deviceId: string, service: string, characteristic: string,
    listener: (data: Uint8Array) => void): Promise<() => Promise<void>>;
}
interface TreadmillCapabilities {
  telemetry: boolean;
  startStop: boolean;
  targetSpeed: boolean;
  incline: boolean;
}
interface Telemetry {
  timestamp: number;
  speedKmh?: number;
  distanceM?: number;
  elapsedSec?: number;
}
```
Контракт намеренно не содержит write или writeDescriptor. Web Bluetooth доступен только на secure context, требует пользовательского chooser и разрешений для каждого GATT service; Chromium/Linux требует experimental web platform features и зависит от BlueZ/D-Bus.
Драйверы реализуют обнаружение возможностей, декодирование событий и (после safety gate) операции управления. Неизвестные данные — undefined, не ноль. Скорость км/ч, дистанция метры, время секунды. Конвертация единиц только на границе протокола. Рекламируемые возможности отличаются от фактически проверенных.

## Состояния
Соединение: disconnected → scanning → connecting → connected → disconnecting; error на любом переходе. Двигатель отдельно: unknown / idle / starting / running / stopping / fault. ACK не переводит двигатель в running/idle без подтверждения. При потере связи — unknown, блокировка команд, без автоматического запуска. Очередь команд сериализована; timeout, отказ, устаревшие уведомления и дубликаты обрабатываются явно. Не повторять команды двигателя автоматически.

## Данные и тестирование
Preferences для настроек; хранилище истории выбирается после оценки объёма (SQLite — кандидат). Логи: timestamp, direction, service, characteristic, HEX, outcome; экспорт по действию пользователя, идентификаторы маскируются. Unit: golden fixtures, malformed packets, endian, flags, checksum; integration: mock BLE, отказ, timeout, disconnect; hardware: отдельный ручной план после safety gate. CI не взаимодействует с двигателем.

## UX
Explorer — read-only по умолчанию. Remote показывает подтверждённую скорость отдельно от целевой, состояние соединения и ошибки. Недоступные операции отключены. Программный STOP не обозначать аварийной остановкой. При неизвестном состоянии показывать предупреждение и необходимость независимой остановки.

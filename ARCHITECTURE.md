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

Bootstrap реализует web entry и mock transport: composition root предоставляет `BleTransport`, экран получает его через Vue DI. Capacitor Android/iOS проекты и их собственные lockfile расположены в `src-capacitor/`; BLE plugin установлен только в нативную Capacitor часть. Vue-код не импортирует Capacitor BLE plugin. `org.example.treadmill` — временный application ID.

UI → feature/use case → driver → BLE transport → device. Notifications → parser → normalized events → store → UI. Composition root injects dependencies. Shared protocol modules не импортируют entities; контракты драйвера размещаются рядом с протоколами, entity адаптирует их к доменной модели.

## Предлагаемые контракты (не реализованы)
```ts
interface BleTransport {
  connect(deviceId: string): Promise<void>;
  disconnect(): Promise<void>;
  read(service: string, characteristic: string): Promise<Uint8Array>;
  write(service: string, characteristic: string, data: Uint8Array): Promise<void>;
  subscribe(service: string, characteristic: string,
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
Драйверы реализуют обнаружение возможностей, декодирование событий и (после safety gate) операции управления. Неизвестные данные — undefined, не ноль. Скорость км/ч, дистанция метры, время секунды. Конвертация единиц только на границе протокола. Рекламируемые возможности отличаются от фактически проверенных.

## Состояния
Соединение: disconnected → scanning → connecting → connected → disconnecting; error на любом переходе. Двигатель отдельно: unknown / idle / starting / running / stopping / fault. ACK не переводит двигатель в running/idle без подтверждения. При потере связи — unknown, блокировка команд, без автоматического запуска. Очередь команд сериализована; timeout, отказ, устаревшие уведомления и дубликаты обрабатываются явно. Не повторять команды двигателя автоматически.

## Данные и тестирование
Preferences для настроек; хранилище истории выбирается после оценки объёма (SQLite — кандидат). Логи: timestamp, direction, service, characteristic, HEX, outcome; экспорт по действию пользователя, идентификаторы маскируются. Unit: golden fixtures, malformed packets, endian, flags, checksum; integration: mock BLE, отказ, timeout, disconnect; hardware: отдельный ручной план после safety gate. CI не взаимодействует с двигателем.

## UX
Explorer — read-only по умолчанию. Remote показывает подтверждённую скорость отдельно от целевой, состояние соединения и ошибки. Недоступные операции отключены. Программный STOP не обозначать аварийной остановкой. При неизвестном состоянии показывать предупреждение и необходимость независимой остановки.

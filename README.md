# Treadmill

Мобильное приложение для управления совместимыми беговыми дорожками через Bluetooth Low Energy (BLE) и регистрации тренировок. Первая целевая модель — APPLEGATE HOMERUN.

## Цели MVP
- Поиск, подключение, исследование GATT и журнал пакетов.
- Отображение подтверждённой телеметрии: скорость, дистанция, время при наличии данных.
- Управление запуском, остановкой и скоростью только после проверки совместимости и безопасности.
- Локальная история тренировок; без регистрации и backend.

Не цели MVP: облачная синхронизация, социальные функции, автоматическое управление скоростью, Apple Watch. HealthKit и watchOS — отдельные последующие этапы.

## Стек
Quasar 2 + Vite / Vue 3 Composition API / TypeScript strict / Pinia / Vue Router / Capacitor 8 / @capacitor-community/bluetooth-le 8 / Vitest / ESLint / Prettier. Версии фиксируются в `package-lock.json` и `src-capacitor/package-lock.json`. Node.js 26 (через nvm) указан в `.nvmrc`.

## Статус
BLE Explorer и WebBleTransport реализованы. Software-проверки lint/typecheck/test/web build проходят; Chromium 159 на localhost видит Web Bluetooth API при включённом experimental flag, BlueZ 5.85 доступен. Реальный browser chooser/GATT сеанс и проверка на iPhone ещё не выполнены. Этап 1 также остаётся открыт: Android release build ранее остановился из-за отсутствующих Java/JDK и Android SDK tools. iOS native build требует macOS/Xcode или облачной сборки.

## Документы
- [AGENTS.md](AGENTS.md) — правила работы агентов.
- [ROADMAP.md](ROADMAP.md) — этапы и критерии.
- [ARCHITECTURE.md](ARCHITECTURE.md) — границы модулей.
- [FTMS](ftms.md), [FitShow](fitshow.md) — протоколы.
- [APPLEGATE HOMERUN](applegate-homerun.md) — журнал исследования.

## Запуск

```sh
nvm install
nvm use
npm ci
npm run dev
```

В Capacitor приложение использует `@capacitor-community/bluetooth-le` версии 8.4.0, закреплённой в `src-capacitor/package.json` и lockfile; API сверялось с [документацией проекта](https://github.com/capacitor-community/bluetooth-le). В Chromium применяется Web Bluetooth API. В браузерах без Web Bluetooth приложение переключается на mock с сообщением о причине; при ошибке соединения в браузере mock включается кнопкой. Для разработки mock можно включить через `?ble=mock`. Запись характеристик и команды управления двигателем не реализованы.

## BLE Explorer в браузере

Web Bluetooth требует безопасный origin: HTTPS либо `localhost`. При сканировании браузер открывает `navigator.bluetooth.requestDevice()`; пользователь сам выбирает устройство и подтверждает разрешение. В отличие от нативного транспорта, браузерный API не предоставляет пассивный поток всех рекламных устройств и не сообщает RSSI через этот chooser.

На Linux Web Bluetooth в Chromium экспериментален: включите `chrome://flags/#enable-experimental-web-platform-features`. Требуются ядро Linux 3.19+ и BlueZ 5.41+; если BlueZ ниже 5.43, [статус реализации Web Bluetooth](https://github.com/whatwg/bluetooth/blob/main/implementation-status.md) указывает запуск bluetoothd с экспериментальными интерфейсами (`bluetoothd -E`). Проверьте, что служба BlueZ активна и браузер имеет доступ к D-Bus BlueZ. Поддержка зависит от сборки Chromium и окружения; Firefox не предоставляет этот API.

Web Bluetooth ограничивает GATT доступ сервисами, разрешёнными при выборе устройства. Сейчас запрашиваются Device Information (0x180A), FTMS (0x1826) и профильный сервис FITSHOW (0xFFF0). Остальные пользовательские сервисы браузер может не открыть, если они не были явно добавлены в `optionalServices`.

Локальная проверка Linux/BlueZ:

```sh
uname -r
bluetoothctl --version
systemctl is-active bluetooth
```

Откройте приложение в Chromium на `localhost`, нажмите «Сканировать», выберите BLE устройство и разрешите подключение. Реальная аппаратная проверка не заменяется mock или обычным web build.

Основные проверки:

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

Для подготовки Android-проекта и синхронизации web assets без запуска Gradle:

```sh
npm run cap:sync:android
```

Для Android release build установите Android Studio 2025.2.1 или новее и Android SDK API 24+; Android Studio включает подходящий JDK. Затем выполните `npm run build:android`. Скрипт собирает Capacitor UI, синхронизирует плагин и запускает нативную сборку.

## iOS build

Нативный проект расположен в `src-capacitor/ios`. Локальная iOS сборка требует macOS, Xcode 26+ и Xcode Command Line Tools. Capacitor 8 использует Swift Package Manager по умолчанию; CocoaPods нужен только если он потребуется отдельной зависимостью. Для установки на устройство или распространения понадобится настроить Bundle ID, Apple Development/Distribution certificate и соответствующий provisioning profile; публикация и подпись в этом репозитории не выполнялись.

Из Linux облачную iOS сборку можно настроить в Codemagic: подключить Git репозиторий, добавить `codemagic.yaml`, выбрать macOS runner, настроить workflow с `npm ci`, web build, `npx cap sync ios` и `xcode-project build-ipa`. Для подписанной сборки Codemagic требует Apple Developer Program, сертификат и provisioning profile (либо интеграцию App Store Connect API для получения signing assets). Ничего из этого не создавалось и не покупалось для bootstrap.

Идентификатор `org.example.treadmill` временный. До внешнего распространения замените его в `src-capacitor/capacitor.config.ts` на согласованный уникальный идентификатор.

Проверка совместимости зависимостей выполнена 2026-12-12 по [Quasar Capacitor guide](https://quasar.dev/quasar-cli-vite/developing-capacitor-apps/configuring-capacitor/), [Capacitor 8 environment setup](https://capacitorjs.com/docs/v8/getting-started/environment-setup), [BLE plugin compatibility table](https://github.com/capacitor-community/bluetooth-le) и [Codemagic Capacitor guide](https://docs.codemagic.io/yaml-quick-start/building-an-ionic-app/). Capacitor 8 требует Node 22+, Android Studio 2025.2.1+ и SDK API 24+; iOS требует macOS и Xcode 26+. Capacitor 8 использует Swift Package Manager для iOS по умолчанию.

## Безопасность
Приложение не является аварийным выключателем. До восстановления независимой остановки и проверки поведения при потере связи — только пассивная диагностика и симулятор. Не запускать неисправное полотно. Не считать BLE ACK подтверждением физического движения или остановки. Лицензия и условия публикации пока не определены.

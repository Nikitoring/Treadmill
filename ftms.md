# Bluetooth Fitness Machine Service (FTMS)

Источник для проверки: https://www.bluetooth.com/specifications/specs/fitness-machine-service-1-0/ . Версию спецификации и errata необходимо зафиксировать перед реализацией. Ниже — рабочая карта на основе предыдущих экспериментов, не полный нормативный текст.

| UUID | Назначение |
|---|---|
| 1826 | Fitness Machine Service |
| 2ACC | Fitness Machine Feature |
| 2ACD | Treadmill Data |
| 2AD3 | Training Status |
| 2AD4 | Supported Speed Range |
| 2AD5 | Supported Inclination Range |
| 2AD9 | Fitness Machine Control Point |
| 2ADA | Fitness Machine Status |

## Декодирование
Little-endian. Treadmill Data имеет flags; наличие полей и смещения зависят от flags. Скорость в сотых км/ч; 2C 01 = 3.00, F4 01 = 5.00. Не читать фиксированные offsets без проверки flags и длины. Speed Range: min/max/increment в сотых км/ч.

## Исторические результаты Control Point
Это журнал, не инструкция для запуска двигателя. Подписка на indications и управление сеансом должны соответствовать спецификации.

| Запрос HEX | Ответ HEX | Наблюдение |
|---|---|---|
| 00 | 80 00 01 | Request Control принят |
| 07 | 80 07 01 | Start/Resume принят; пользователь подтвердил движение на 1 км/ч |
| 02 2C 01 | 80 02 03 | Target Speed 3 км/ч отклонён: Invalid Parameter |
| 02 C8 00 | 80 02 03 | Target Speed 2 км/ч отклонён; пользователь подтвердил, что полотно уже двигалось |
| 08 01 | 80 08 01 | Stop принят; физическая остановка отдельно не задокументирована |

Response Code 80, request opcode, result code. 01 — success, 03 — invalid parameter. Причина отказа скорости не установлена. Нельзя считать advertised feature доказательством поддержки команды. До выяснения причин targetSpeed=false в профиле этой модели.

## Тесты
Проверить feature flags, speed range, условные поля Treadmill Data, короткие пакеты, неизвестные flags, корреляцию ответа с запросом, timeout, отказ и отсутствие физического подтверждения. Использовать mock и записанные пакеты.

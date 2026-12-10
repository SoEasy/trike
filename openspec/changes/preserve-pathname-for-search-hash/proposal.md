## Why

Строковый переход только с query или hash ошибочно отправляет приложение с вложенного пути на `/`. Пустая строка также не учитывает различие History V4 и V5.

## What Changes

- Разрешать строки без pathname относительно текущей локации для `push` и `replace`, сохраняя различие пустой строки V4/V5.
- Проверить очищение старых search/hash и передачу результата хранилищу; использовать фактическую локацию хранилища.

## Capabilities

### New Capabilities

Нет.

### Modified Capabilities

- `trike-history`: строковые переходы без pathname.

## Impact

`packages/history`: разрешение адреса и тесты V4/V5. Согласовать общий resolver с `support-location-object-navigation`; `support-string-create-href` отвечает за отдельный API.

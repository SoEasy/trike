## Why

V4-блокировка разрешает `false`, хотя History 4.7.2 отменяет переход; кроме того, значения по умолчанию и `true` обрабатываются иначе. Это ломает существующие защиты при переходе на Trike.

## What Changes

- **BREAKING**: согласовать решение V4 с History: `false` отменяет переход, `true`, `null` и `void` из callback разрешают его, строки передаются в подтверждение.
- `block()` и `block(undefined)` используют запрет по умолчанию; явный `null` на runtime не устанавливает prompt. Расширение типов callback до `void` выполняется в отдельном изменении №15.
- Проверить отсутствие диалога для булевых решений и сохранить независимость глобального `canLeaveGuard`.

## Capabilities

### New Capabilities

Нет.

### Modified Capabilities

- `trike-history`: решение о переходе по V4 prompt и его результату.

## Impact

`packages/history/src/trike-history.ts`, тесты History V4. Охват переходов — `fix-transition-blocker-coverage`, целевые аргументы — `pass-target-transition-to-blockers`, отложенный retry — `support-deferred-blocker-retry`, тип `void` — №15, очистка при destroy — №17. Поведение выгрузки страницы не переопределяется.

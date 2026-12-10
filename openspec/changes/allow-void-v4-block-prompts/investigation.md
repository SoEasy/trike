# Исследование пункта 15

## Факты

- `packages/history/src/types.ts:20-25` задаёт callback с результатом `string | boolean | null`, а `:138-142` использует его в `ITrikeHistoryV4.block`. В `trike-history.ts:698-702` локальный `message` также ограничен этими типами и потребует согласования при расширении callback.
- `apps/linear-demo-app/src/history.instance.ts:7` создаёт историю V4, а `src/App.tsx:93` передаёт её в `Router`. В `apps/linear-demo-app/package.json` объявлены `history` 4.7.2 и `react-router-dom` 5.3.4. Проверка `require.resolve('history/package.json', {paths:['./apps/linear-demo-app']})` указала на установленный `node_modules/.pnpm/history@4.7.2/...`; версия в этом файле — 4.7.2. Корневой `package.json` отдельно объявляет `history` 5.3.0.
- Установленный `@types/history` 4.7.11, `index.d.ts:20,51-54`, допускает в `block` функцию `TransitionPromptHook` с результатом `string | false | void`. Установленный `@types/react-router` 5.1.20, `index.d.ts:105-109`, ожидает `history: H.History`; приложение объявляет `@types/react-router-dom` 5.3.3, через который доступны эти типы.
- Основная спецификация `openspec/specs/trike-history/spec.md:412-438` уже описывает регистрацию блокировки, но явно не гарантирует этот типовой вариант.

## Выполненная проверка

`pnpm --filter @trike/demo-linear exec tsc --noEmit --pretty false` завершилась с ошибкой TS2769 в `src/App.tsx:93`: `ITrikeHistoryV4.block` несовместим с `History<unknown>.block`, поскольку `TransitionPromptHook` может вернуть `void`, а текущий callback — нет. Команда не записывала результаты и не устанавливала зависимости.

Проверка подтверждает исходный дефект, но не доказывает, что после исправления не появятся следующие диагностические ошибки; полная повторная проверка отложена до реализации. Проверка итоговых опубликованных деклараций не проводилась. Вопрос runtime-интерпретации значений относится к пункту 8, вопрос доставки зависимости деклараций — к пункту 16; их решение не включено в это предложение.

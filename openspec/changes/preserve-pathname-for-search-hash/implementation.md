# Реализация

Общий `makeLocation` разрешает строку при выполнении операции: парсер оставляет отсутствующий pathname неопределённым, а resolver подставляет текущий pathname либо `/` для пустой строки V4. Объектная ветка и `createHref` не изменены. После фиксации перехода источник результата — `currentLocation` хранилища.

## Проверки

- `pnpm --filter @trike/history test` — 135 тестов прошли, включая `test:types`.
- `pnpm --filter @trike/history typecheck` — успешно.
- `openspec validate preserve-pathname-for-search-hash --strict` — успешно.
- Матрица строковых назначений для push/replace сверена с установленными `history-v4` 4.7.2 и `history` 5.3.0; проверены очередь и преобразующее хранилище, URL и уведомления.

Браузерная проверка не выполнялась: URL проверен моделью браузера. Полная совместимость относительных путей и строковый `createHref` вне области изменения.

## Состав изменения

- `packages/history/src/utils.ts`
- `packages/history/src/trike-history.ts`
- `packages/history/test/location-string.test.ts`
- `openspec/changes/preserve-pathname-for-search-hash/tasks.md`
- `openspec/changes/preserve-pathname-for-search-hash/implementation.md`
- Исходные артефакты change: `proposal.md`, `design.md`, `investigation.md`, `specs/trike-history/spec.md`.

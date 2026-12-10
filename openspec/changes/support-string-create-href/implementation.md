# Реализация

`createHref` возвращает строковый аргумент без преобразований; объект по-прежнему передаётся в `createPath`, без навигационного resolver и нормализации разделителей. Метод класса принимает оба варианта, как интерфейсы V4 и V5.

## Проверки

- `pnpm --filter @trike/history test` — 140 тестов пройдено, включая проверку типов `test:types`.
- `pnpm --filter @trike/history typecheck` — успешно.
- `openspec validate support-string-create-href --strict` — успешно.
- Контрактные тесты охватывают строки при разных текущих локациях, объектные разделители, отсутствие побочных эффектов и href React Router 5 Link.

React Test Renderer выводит предупреждения об устаревании и настройке `act`; тест Link проходит. Браузерный стенд отдельно не запускался.

## Состав изменений

- `packages/history/src/trike-history.ts` — тип и обработка строкового аргумента.
- `packages/history/test/create-href.test.ts` — runtime и интеграционные проверки.
- `packages/history/test/api-types.ts` — проверки публичных типов.
- `openspec/changes/support-string-create-href/tasks.md` — отметки выполненных задач.
- `openspec/changes/support-string-create-href/implementation.md` — результат реализации и проверок.
- `openspec/changes/support-string-create-href/proposal.md`, `design.md`, `investigation.md`, `specs/trike-history/spec.md` — исходные артефакты change.

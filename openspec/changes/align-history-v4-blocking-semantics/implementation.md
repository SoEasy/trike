## Реализация

V4 устанавливает `false` только для отсутствующего или `undefined` аргумента, сохраняет `null` как отсутствие prompt и обрабатывает непосредственное значение и результат callback одинаково: строка передаётся `window.confirm`, строгое `false` запрещает переход, остальные значения разрешают. Активный `false` учитывается при `beforeunload`. `canLeaveGuard` и V5 не менялись.

## Проверки

- `pnpm --filter @trike/history exec vitest run test/v4-blocking-semantics.test.ts test/prepared-transition.test.ts test/blocker-coverage.test.ts` — 35 тестов успешно.
- `pnpm --filter @trike/history test` — 114 runtime-тестов и проверка типов успешно.
- `pnpm --filter @trike/history test:types` — успешно после дополнения типовых проверок.
- `pnpm typecheck` — успешно; API Extractor сообщил предупреждения о release tags и TSDoc.
- `openspec validate align-history-v4-blocking-semantics --strict` — успешно.
- Матрица в тесте сравнивает History 4.7.2 через собственную dev-зависимость пакета `history-v4` с Trike при обоих ответах подтверждения; реальные системные диалоги не открываются. Тест retry №6 использует History 5 из собственной зависимости пакета.

Публичный тип callback пока не допускает `void`: проверка фиксирует это до изменения №15. Очистка V4 blocker при `destroy` остаётся предметом №17. Браузерный стенд отдельно не запускался.

## Файлы изменения

- `packages/history/src/trike-history.ts`
- `packages/history/package.json`
- `pnpm-lock.yaml`
- `packages/history/test/prepared-transition.test.ts`
- `packages/history/test/api-types.ts`
- `packages/history/test/v4-blocking-semantics.test.ts`
- `openspec/changes/align-history-v4-blocking-semantics/.openspec.yaml`
- `openspec/changes/align-history-v4-blocking-semantics/proposal.md`
- `openspec/changes/align-history-v4-blocking-semantics/design.md`
- `openspec/changes/align-history-v4-blocking-semantics/investigation.md`
- `openspec/changes/align-history-v4-blocking-semantics/specs/trike-history/spec.md`
- `openspec/changes/align-history-v4-blocking-semantics/tasks.md`
- `openspec/changes/align-history-v4-blocking-semantics/implementation.md`

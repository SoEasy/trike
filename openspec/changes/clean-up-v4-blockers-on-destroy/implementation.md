## Реализация

Экземпляр хранит функцию очистки текущей V4-регистрации и вызывает её при `destroy()`. При повторной регистрации прежний обработчик удаляется; устаревшая функция снятия не меняет текущий prompt. `false` остаётся активным prompt, V5 и `canLeaveGuard` не изменены. Изменения согласованы с уже реализованными переходами, отложенным retry и семантикой V4 из пунктов 3, 6 и 8; новый публичный контракт нескольких блокировок не вводится.

## Проверки

- `pnpm --filter @trike/history test` — 117 runtime-тестов и `test:types` успешно.
- `pnpm --filter @trike/history typecheck` — успешно.
- `pnpm typecheck` — успешно; API Extractor сообщил предупреждения о release tags, TSDoc и forgotten export.
- `openspec validate clean-up-v4-blockers-on-destroy --strict` — успешно.
- Модельные тесты проверяют `beforeunload`, удаление обработчика, повторную очистку, другой экземпляр и повторную регистрацию V4. Реальные системные диалоги не открывались.

## Файлы изменения

- `packages/history/src/trike-history.ts`
- `packages/history/test/blocker-destroy.test.ts`
- `openspec/changes/clean-up-v4-blockers-on-destroy/.openspec.yaml`
- `openspec/changes/clean-up-v4-blockers-on-destroy/proposal.md`
- `openspec/changes/clean-up-v4-blockers-on-destroy/design.md`
- `openspec/changes/clean-up-v4-blockers-on-destroy/investigation.md`
- `openspec/changes/clean-up-v4-blockers-on-destroy/specs/trike-history/spec.md`
- `openspec/changes/clean-up-v4-blockers-on-destroy/tasks.md`
- `openspec/changes/clean-up-v4-blockers-on-destroy/implementation.md`

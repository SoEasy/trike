# Реализация

Расширен результат callback V4 типом `void`; внутренний тип результата согласован без изменения логики выполнения. Проверки типов охватывают прежние варианты prompt, callback без результата, присваивание `ITrikeHistoryV4` к `History` из `@types/history` 4.7.11 без приведения и сигнатуру V5. Для независимой проверки добавлен dev alias `@types/history-v4`; production-зависимости не менялись.

## Проверки

- `pnpm --filter @trike/history test` — 114 тестов и проверка типов прошли; после дополнения проверки V5 повторно выполнен `pnpm --filter @trike/history test:types`.
- `pnpm --filter @trike/history typecheck` — успешно.
- `pnpm --filter @trike/history build` — успешно; API Extractor сообщил предупреждения о release tags, TSDoc и неэкспортированном базовом интерфейсе.
- `pnpm --filter @trike/demo-linear exec tsc --noEmit --pretty false` — успешно с установленными History 4.7.2 и его типами 4.7.11.
- Проверена `packages/history/dist/index.d.ts`: callback `TBlockPromptV4` содержит `void`, `ITrikeHistoryV4.block` принимает необязательный prompt, а `ITrikeHistoryV5.block` принимает `TBlockerV5`.
- `openspec validate allow-void-v4-block-prompts --strict` — успешно.

Сборка проверена в текущем рабочем окружении; доставка внешней зависимости типов опубликованного пакета остаётся за пределами этого изменения.

## Состав изменений

- `packages/history/src/types.ts`
- `packages/history/src/trike-history.ts`
- `packages/history/test/api-types.ts`
- `packages/history/package.json`
- `pnpm-lock.yaml`
- `openspec/changes/allow-void-v4-block-prompts/tasks.md`
- `openspec/changes/allow-void-v4-block-prompts/implementation.md`

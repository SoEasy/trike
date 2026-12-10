# Реализация

Проверка выполняется после нормализации `createWindow` и до поиска окна. При восстановлении проверяются все собственные пары ключа и префикса до изменения ревизии и состояния; ошибка содержит ключ. Формат не запрещает имена свойств прототипа. Реестр и копирование сохраняют прежнюю защиту собственных ключей.

Регрессии проверяют разделители, нормализацию и повторное создание, несовместимые неактивные окна и несовпадение ключа, неизменность снимка и состояния, а также применение подготовленного перехода после отказа. Существующие тесты покрывают восстановление совместимых снимков, специальные ключи и неизвестные префиксы.

Документация отдельно описывает внешние снимки и браузерную историю: обновление текущего `history.state` до запуска драйвера не преобразует остальные записи, которые недоступны для произвольного перечисления и переписывания.

Проверки: `pnpm test` — 159 тестов и `test:types` прошли; `pnpm --filter @trike/history test:types`, `pnpm typecheck`, `openspec validate validate-window-prefix-format --strict` и `git diff --check` прошли. Сборка выводит предупреждения API Extractor и тесты React — предупреждения тестового окружения. Браузерный стенд не запускался. Проверка не является полной валидацией структуры снимка и не определяет политику percent-кодирования.

## Состав изменения

- `packages/history/src/multi-navigation-store.ts`
- `packages/history/test/multi-navigation-store.test.ts`
- `docs/MULTI_WINDOW_PREFIX_MIGRATION.md`
- `openspec/changes/validate-window-prefix-format/.openspec.yaml`
- `openspec/changes/validate-window-prefix-format/proposal.md`
- `openspec/changes/validate-window-prefix-format/design.md`
- `openspec/changes/validate-window-prefix-format/investigation.md`
- `openspec/changes/validate-window-prefix-format/specs/trike-multi-navigation-store/spec.md`
- `openspec/changes/validate-window-prefix-format/tasks.md`
- `openspec/changes/validate-window-prefix-format/implementation.md`

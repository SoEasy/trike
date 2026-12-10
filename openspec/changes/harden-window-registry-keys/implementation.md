# Реализация

Внутренний реестр использует объект без прототипа, а наличие окна проверяется по собственному ключу. Общая функция копирования сохраняет собственные перечисляемые ключи и отдельные массивы истории как при создании снимка, так и при восстановлении, в том числе при подготовке и применении переходов. Форма снимка остаётся объектной.

Проверены имена `constructor`, `toString`, `__proto__`, их жизненный цикл, JSON и structured clone, наследуемые записи и изоляция подготовленных переходов. Не менялись политика неизвестных префиксов и формат префиксов из отдельных изменений №13 и №18. Браузерный стенд не запускался; structured clone проверен в Node.js. Произвольные повреждённые снимки и глубокое копирование вне области изменения.

Проверки:

- `pnpm --filter @trike/history test` — 149 тестов пройдены, включая `test:types`.
- `pnpm --filter @trike/history typecheck` — успешно.
- `openspec validate harden-window-registry-keys --strict` — успешно.

Файлы реализации:

- `packages/history/src/multi-navigation-store.ts`
- `packages/history/test/multi-navigation-store.test.ts`
- `openspec/changes/harden-window-registry-keys/tasks.md`
- `openspec/changes/harden-window-registry-keys/implementation.md`

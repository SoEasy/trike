## Реализация

`history` 5.3.0 перенесён из devDependencies в dependencies пакета; lockfile обновлён. Тестовые зависимости `history-v4`, `@types/history-v4`, React и React Router сохранены. Конфигурация Rollup не менялась.

В свежем tarball `@trike/history` версии `0.0.1` поле production-зависимостей равно `{"history":"5.3.0"}`; `history` в devDependencies отсутствует.

## Проверки

- `pnpm --filter @trike/history test:package` — свежая штатная сборка и `pnpm pack`, затем установка tarball и TypeScript 5.5.4 в два временных проекта вне репозитория. С `skipLibCheck: false` проверены публичные типы и загрузка ESM. Трасса TypeScript подтверждает разрешение деклараций через history 5.3.0; при собственной зависимости потребителя history 4.7.2 версия 5.3.0 находится внутри пакета. Имя tarball определяется по единственному архиву в новой временной директории, без привязки к версии пакета. Временные файлы удаляются после проверки.
- `pnpm --filter @trike/history test` — 168 тестов и `test:types` успешно.
- `pnpm --filter @trike/history typecheck` — успешно.
- `openspec validate declare-history-types-dependency --strict` — успешно.

Проверка tarball использует npm и доступ к реестру для установки зависимостей; она не проверяет другие менеджеры пакетов или версии TypeScript. Сборка выводит существующие предупреждения API Extractor о тегах и TSDoc.

# Реализация

Объект разрешается внутри очереди переходов относительно текущей локации. V4 нормализует компоненты и выбирает определённый `state` объекта; V5 сохраняет явно заданные части и использует второй аргумент состояния. Ключ создаётся драйвером. URL собирается отдельно от публичной локации; `createHref` сохраняет прежнюю реализацию. Строковая ветвь resolver сохранена для последующего изменения `preserve-pathname-for-search-hash`.

Проверены эталонные history 4.7.2 и 5.3.0, push/replace, состояние, ключи, очередь, преобразующее и многоконное хранилища и React Router 5 Link. Типы проверяют класс, фабрику, интерфейсы и совместимость Router. Относительные пути и отдельная строковая семантика query/hash остаются за пределами изменения. React 19 выводит предупреждение об устаревшем react-test-renderer и поддержке act в тестовой среде.

Многоконное хранилище трактует явно undefined pathname как пустой путь: запись попадает в корень активного окна, а публичный pathname получает префикс этого окна. Драйвер передаёт исходное undefined хранилищу без подстановки текущего pathname.

Проверки: `pnpm --filter @trike/history test`, `pnpm --filter @trike/history test:types`, `pnpm --filter @trike/history typecheck`, `openspec validate support-location-object-navigation --strict`.

## Состав изменений

- `packages/history/src/types.ts`, `src/index.ts`, `src/trike-history.ts`, `src/multi-navigation-store.ts`
- `packages/history/test/api-types.ts`, `test/location-object.test.ts`, `tsconfig.test.json`
- `packages/history/package.json`, `pnpm-lock.yaml`
- `openspec/changes/support-location-object-navigation/tasks.md`, `implementation.md`

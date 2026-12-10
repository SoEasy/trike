# Реализация

Контракт хранилища расширен обязательной подготовкой перехода. Поставляемые хранилища вычисляют план на отдельной модели, применяют его однократно и отклоняют устаревшие планы через `StaleNavigationTransitionError`. Методы `on*` используют тот же механизм. Снимки не разделяют массивы записей и структуры окон с живым состоянием.

Драйвер передаёт blocker фактическую подготовленную цель и действие до применения. Отказ браузерного перехода возвращает служебный курсор. При изменении store внутри blocker устаревший план не применяется; новая попытка выполняется явно, без повторного вызова blocker в цикле. Поведение отложенного `retry` остаётся предметом отдельного изменения №6.

После ревью commit перенесён за создание служебной записи: исходный снимок сохраняется до изменения store. Проверены восстановление после первого push/replace, снимок перед go и отклонение плана, устаревшего во время подготовки служебной записи.

Возвращаемый `go()` boolean определяется фактическим синхронным commit: устаревший план и ожидание служебного перемещения дают `false`. Оба случая покрыты регрессионными тестами.

Проверки:

- `pnpm --filter @trike/history test` — 77 тестов и проверка типов тестов прошли.
- `pnpm --filter @trike/history typecheck` — прошёл.
- `openspec validate pass-target-transition-to-blockers --strict` — прошёл.
- Браузерный стенд не запускался; браузерные переходы проверены моделью `BrowserModel`.

Изменённые и добавленные файлы:

- `packages/history/src/types.ts`
- `packages/history/src/index.ts`
- `packages/history/src/linear-navigation-store.ts`
- `packages/history/src/multi-navigation-store.ts`
- `packages/history/src/trike-history.ts`
- `packages/history/NAVIGATION-STORE.md`
- `packages/history/test/api-types.ts`
- `packages/history/test/compatibility.test.ts`
- `packages/history/test/guard.test.ts`
- `packages/history/test/prepared-transition.test.ts`
- `openspec/changes/pass-target-transition-to-blockers/tasks.md`
- `openspec/changes/pass-target-transition-to-blockers/implementation.md`

## Проверенный эталон

`apps/linear-demo-app/package.json:13` объявляет `history: 4.7.2`; установленный `apps/linear-demo-app/node_modules/history/package.json:3` также содержит `4.7.2`. Realpath проверенного `apps/linear-demo-app/node_modules/history/createTransitionManager.js` — `node_modules/.pnpm/history@4.7.2/node_modules/history/createTransitionManager.js`. Отдельная зависимость `packages/history/package.json:39` — History 5.3.0 и не является проверяемым V4-эталоном.

`apps/linear-demo-app/node_modules/history/createMemoryHistory.js:141-143` задаёт `false` при пропущенном или undefined аргументе. `createTransitionManager.js:24-45` рассматривает `null` как отсутствие prompt, вычисляет callback, передаёт любую строку в `getUserConfirmation` и для прочих значений использует строгое `result !== false`. В браузерной реализации `createBrowserHistory.js:260-263` default тот же, а стандартное подтверждение — `DOMUtils.js` (`window.confirm`). Для memory history без функции подтверждения строка разрешается с предупреждением; это не browser default.

`node_modules/.pnpm/@types+history@4.7.11/node_modules/@types/history/index.d.ts:20,51-54` допускает boolean/string или callback, возвращающий string/false/void; прямой null и true/null из callback — runtime-случаи, не заявленные этими типами. Trike `packages/history/src/types.ts:21-25,142` допускает null и boolean у callback, но не void.

## Наблюдение

In-memory запуск установленной `createMemoryHistory` с `push('/next')`: `block()`, `block(undefined)`, `block(false)` и callback `false` остались на `/`; `block(null)`, `block(true)`, callback `null` и callback без return перешли на `/next`. Строка без `getUserConfirmation` также перешла с предупреждением. Эксперимент не создавал файлов.

В Trike `packages/history/src/trike-history.ts:637-638` применяет `prompt ?? true`; `:683-685` считает null отсутствием блокировки; `:691-713` разрешает ложный prompt и callback false, а true/undefined направляет в `window.confirm`. Поэтому проблема актуальна; пустая строка также пропускает диалог. Эта проверка статическая, runtime Trike отдельно не запускался. Поведение beforeunload `:640-649` и очистка `:651-654` не исследовались как совместимость браузерного unload.

Смежные изменения: `fix-transition-blocker-coverage` определяет охват переходов, `pass-target-transition-to-blockers` — аргументы, `support-deferred-blocker-retry` — retry V5, №15 — тип void, №17 — destroy. При совместной реализации и архивации проверить пересечения; `canLeaveGuard` — отдельный глобальный механизм.

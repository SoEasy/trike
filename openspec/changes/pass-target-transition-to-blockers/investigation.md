## Проверка актуальности

На текущем дереве проблема воспроизводится. `packages/history/src/trike-history.ts:111-125` проверяет push до `makeLocation`, а `:691-730` передаёт в V4 и V5 текущие `_location` и `_action`. Начальное действие задаётся как `POP` (`:40`). Для программного Back проверка также вызывается до `onGo` (`:183-213`), а браузерный путь сначала мутирует store через `onBrowserNavigation`, затем проверяет и восстанавливает снимок (`:374-386`). `replace` и Forward сейчас вовсе не проходят эту проверку; охват исправляет №3.

Воспроизведение выполнено без создания исходников и тестов: Node загружал `packages/history/src/index.ts` через установленный esbuild (`node_modules/.pnpm/esbuild@0.24.2/node_modules/esbuild/lib/main.js`, `bundle: true`, `write: false`, импорт результата через data URL), создавал минимальную in-memory модель `window.history`, затем для каждого режима создавал `createTrikeHistory(createLinearNavigationStore(), version)`, регистрировал blocker и вызывал `push('/target')`. Получено:

```text
Trike 4 / POP
Trike 5 / POP
```

Контрольный вызов `createMemoryHistory()` из локальных `history@4.7.2` и `history@5.3.0`, регистрация blocker и тот же push дали:

```text
4.7.2 /target PUSH
5.3.0 /target PUSH
```

В V4 исходники `node_modules/.pnpm/history@4.7.2/node_modules/history/createMemoryHistory.js:64-70,92-98,107-113` готовят целевые location и action до подтверждения. V5 `node_modules/.pnpm/history@5.3.0/node_modules/history/index.js:609-614,626-668` делает то же для push, replace и go. Это сравнение относится к передаваемым данным, не к семантике retry или false.

## Границы контракта

`packages/history/src/types.ts:41-66` возвращает `targetLocation` только из уже выполняющих переход `onGo`/`onBrowserNavigation`; push/replace возвращают лишь состояние. `linear-navigation-store.ts:27-39` меняет массив и курсор; `:42-60` делегирует go; `multi-navigation-store.ts:107-155` декодирует и преобразует цель, изменяя состояние. Поэтому драйвер не может надёжно вычислить цель из входа или непрозрачного `S`. `packages/history/test/helpers/browser.ts:1-40` содержит модель браузера с отдельными задачами popstate; текущие `packages/history/test/compatibility.test.ts` и `history.test.ts` — места для интеграционных проверок.

№3 определяет единый вход проверки и отсутствие промежуточной мутации, но до согласования оставляет форму интерфейса открытой. Здесь предложен обязательный конкретный prepare/commit; №6 отдельно определяет повторную попытку, №8 — V4 false, №17 — очистку и №2 — восстановление позиции браузера. Изменения должны объединять полные сценарии общих requirements при интеграции.

# Исследование пункта 12

## Реализация и типы

`.ai/PROBLEMS.md:45-47` описывает дефект; номер строки реализации устарел. `packages/history/src/trike-history.ts:241-243` передаёт объект `createPath`, а `packages/history/src/utils.ts:39-42` деструктурирует `pathname`, `search`, `hash` и конкатенирует их. У строки `search` — функция. `packages/history/src/types.ts:117-119,138-148` наследует метод из History 5; `node_modules/history/index.d.ts:158,189` допускает `To = string | Partial<Path>`, тогда как конкретный класс принимает только `Partial<Location>`.

## Проверка выполнения

2026-12-09 исходный TypeScript собран установленным esbuild в памяти и вызван метод прототипа без создания файлов. Для `/details?q=1#top`, `?q=1` и `#top` Trike вернул `/function search() { [native code] }`; History 5.3.0 memory history вернул каждую строку без изменений. History 4.7.2 memory history для каждого строкового вызова выбросил `search.charAt is not a function`. Объект `{pathname:'/orders', search:'?page=2', hash:'#list'}` дал `/orders?page=2#list`, а `{}` дал `/` во всех трёх реализациях.

Тело Trike `createHref` и `createPath` не обращается к состоянию, не записывает вход и не вызывает слушателей; это статическое свидетельство отсутствия побочных эффектов, отдельная runtime-регрессия запланирована в tasks. `openspec/specs/trike-history/spec.md:395-410` закрепляет object search/hash как есть; History 5 (`node_modules/history/index.js:151-153,753-762`) и History 4.7.2 (`apps/linear-demo-app/node_modules/history/PathUtils.js:48-60`) нормализуют их, поэтому полная объектная эквивалентность не предполагается. Browser History 4.7.2 использует object `createPath` с basename (`apps/linear-demo-app/node_modules/history/createBrowserHistory.js:156-157`).

## React Router и соседние изменения

Установленный `react-router-dom` 5.3.4 (`node_modules/.pnpm/react-router-dom@5.3.4_react@19.0.0/node_modules/react-router-dom/esm/react-router-dom.js:101-105,180-190`) передаёт в `createHref` нормализованный объект, а при активации вызывает `push`/`replace` с исходным назначением. Поэтому прямой строковый дефект сам по себе не доказывает сломанный href этого Link; объектная навигация рассматривается в `support-location-object-navigation`. `preserve-pathname-for-search-hash` относится к разрешению назначения перехода, а не к сериализации строки ссылки.

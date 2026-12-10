# Исследование пункта 5

## Подтверждение

`packages/history/src/types.ts:119-152` наследует `push`/`replace` от History 5, чей `To` включает `Partial<Path>`. При этом `packages/history/src/trike-history.ts:111-123,139-148,249-250` принимает `string` и отправляет оба вызова в `parsePath`; `packages/history/src/utils.ts:45-60` вызывает `remaining.indexOf`. Приведённая в `.ai/PROBLEMS.md:17` ссылка на строку 160 устарела.

Проверка 2026-12-09: существующий исходный TypeScript собран локальным esbuild **в памяти**, импортирован как data URL, создан минимальный `window` с in-memory `history`, затем для каждой пары версии 4/5 и метода push/replace вызван `{ pathname: '/about' }`. Все четыре вызова синхронно выбросили `TypeError: remaining.indexOf is not a function`. Файлы реализации и тестов при этом не создавались.

`packages/history/test/compatibility.test.ts:15-22,194-195` проверяет строковые вызовы и state; `packages/history/test/guard.test.ts:71` также использует строку. Имеющиеся проверки не воспроизводят объектные переходы. `openspec/specs/trike-history/spec.md:184-218` гарантирует только абсолютные строки и отделяет результат замены хранилища; данная дельта добавляет контракт, сохраняя исходные требования целиком.

## Локальные версии и интеграция

- `apps/linear-demo-app/package.json:13` объявляет History `4.7.2`; реальный `apps/linear-demo-app/node_modules/history/package.json` разрешается в `/Users/tochkamac/Documents/Code/_libs/trike/node_modules/.pnpm/history@4.7.2/node_modules/history/package.json`. Проверенный исходник: `/Users/tochkamac/Documents/Code/_libs/trike/node_modules/.pnpm/history@4.7.2/node_modules/history/LocationUtils.js:20-69`. Он нормализует search/hash, использует object.state если он определён, иначе второй аргумент; генерируемый ключ заменяет входной; отсутствующий, пустой или undefined pathname берётся из текущей локации. Разрешение относительных pathname и декодирование не включены в этот change.
- Дополнительно установлен `4.10.1` по реальному пути `/Users/tochkamac/Documents/Code/_libs/trike/node_modules/.pnpm/history@4.10.1/node_modules/history/package.json`; ранее проверен его `esm/history.js:56-110`. Это отдельная установленная версия, не версия демо; указанные правила объекта совпадают с проверенной 4.7.2.
- `node_modules/.pnpm/history@5.3.0/node_modules/history/index.js:156-169,200-201,227-228`: V5 накладывает части объекта на текущий pathname с пустыми search/hash, затем всегда записывает второй аргумент state (по умолчанию null) и новый ключ. Тип V5 `To` не включает state; дополнительное поле при runtime-вызове игнорируется. Объект накладывается spread-операцией: отсутствующий pathname сохраняет текущий, явно пустой или undefined остаётся таким; отсутствующие search/hash пусты, явно переданные значения, включая undefined и строки без префикса, сохраняются в location. Сериализация URL добавляет разделители отдельно.
- `node_modules/.pnpm/react-router-dom@5.3.4_react@19.0.0/node_modules/react-router-dom/esm/react-router-dom.js:180-190`: Link формирует объект для href и при активации вызывает `method(location)`, поэтому V4 object.state необходим; V5 по своему контракту игнорирует это поле. Проверена установленная версия React Router 5, не все версии React Router.
- `packages/history/src/trike-history.ts:123-129,148-154`: результат берётся из `navigationStore.currentLocation`; `packages/history/src/types.ts:49-73` задаёт абстрактный интерфейс. Не следует считать, что любое хранилище сохраняет логические записи одинаково.

## Границы

№11 `preserve-pathname-for-search-hash` отвечает за недостающий pathname, прежде всего в строках; разрешение объекта должно использовать тот же механизм. №12 `support-string-create-href` отвечает за отдельный API сериализации. Состояние blocker, relative pathname и полная совместимость всех версий за пределами проверенного контракта не входят в работу.

Соседний `preserve-pathname-for-search-hash` проверен: он определяет строки отдельно, включая разницу V4/V5 для пустой строки; общий resolver обязан сохранить разные ветви строк и объектов. `support-string-create-href` сохраняет существующую сериализацию объекта и не использует navigation resolver.

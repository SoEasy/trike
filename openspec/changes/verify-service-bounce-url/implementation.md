## Реализация

Постоянная регрессия в `packages/history/test/service-bounce-url.test.ts` проверяет исходную последовательность без гарда, после каждого опустошения очереди сверяет локацию, URL, курсор, запись хранилища и снимок в `history.state`. Производственный код не менялся. Стенд `blocker.ts` поддерживает `?guard=none` и показывает nativeState; его обычный режим не изменён.

## Проверки

- Целевой Vitest: 1 тест успешно.
- `pnpm test:history`: 169 тестов и `test:types` успешно.
- `pnpm test`: успешно; `pnpm typecheck`: успешно при последовательном запуске. Первый одновременный с тестами запуск typecheck столкнулся с очисткой общей директории сборки; повтор отдельно прошёл.
- `openspec validate verify-service-bounce-url --strict` и `openspec validate --all --strict --json`: успешно, 22 из 22.
- IAB, свежая вкладка: `previous.html` → `blocker.html?guard=none`, блокировка выключена; Replace `/`, Push `/about`, Push `/`, Push `/about/1`, два браузерных Back. После Push URL и location `/about/1`, индекс 3, курсор 3; после первого Back — `/`, индекс 2, курсор 2; после второго — `/about`, индекс 2, курсор 1. Во всех трёх состояниях снимок store совпал с `nativeState.navigationState`, а location — с записью по курсору. `guardDisabled: true`.

Модель не подтверждает особенности всех браузеров, BFCache или жестов. Предупреждения API Extractor и React test renderer сохраняются.

## Состав изменения

- `packages/history/test/service-bounce-url.test.ts`
- `packages/history/test/browser/blocker.ts`
- `openspec/changes/verify-service-bounce-url/{.openspec.yaml,proposal.md,design.md,tasks.md,investigation.md,implementation.md}`
- `openspec/PROBLEMS_AUDIT.md`

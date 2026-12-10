## Результат

Проблема №9 закрыта как не воспроизведённая на проверенных путях. Драйвер и публичный контракт не менялись. В модели программный Forward из `/a` в `/b` после двух Back сообщает одно событие `forward`, `programmatic`, `POP` при равных физических индексах. На защищённой границе браузерный Back после служебного возврата сохраняет единственное событие `back`, `browser`, `POP`; обычный `listen` не вызывается.

## Проверки

- `pnpm --filter @trike/history exec vitest run test/guard.test.ts test/review-regressions.test.ts` — 44 теста.
- `pnpm --filter @trike/history test` — 173 теста и `test:types` успешно.
- `pnpm typecheck` — успешно; сборка вывела предупреждения API Extractor.
- `openspec validate verify-navigation-event-metadata --strict` — успешно.

Дополнительно в IAB проверены два сценария на стенде. На `blocker.html?guard=none` после Replace `/a`, Push `/b`, `/c`, `/d` и двух программных Back программный Forward вернул `/c` и одно событие `forward`, `programmatic`, `POP` с индексами 2 → 2 и локациями `/b` → `/c`. На `index.html?mode=deny` браузерный Back после подготовки `/draft` и служебного возврата оставил `/draft?mode=deny`, индекс 2, один вызов гарда, ноль вызовов обычного слушателя и одно событие `back`, `browser`, `POP`. Blocker в стенде был выключен; системных диалогов не было.

Результат относится к проверенным сценариям, а не ко всем возможным сочетаниям переходов и браузеров.

## Состав изменения

- `packages/history/test/guard.test.ts` — обе регрессии.
- `openspec/PROBLEMS_AUDIT.md` — закрытие пункта №9.
- `openspec/changes/verify-navigation-event-metadata/design.md`, `tasks.md`, `implementation.md` — уточнение места закрытия, отметки задач и этот отчёт.
- Уже подготовленные артефакты изменения: `.openspec.yaml`, `proposal.md`, `investigation.md`; в `proposal.md` уточнено место закрытия. `skip_specs: true`, дельта спецификации не создавалась.

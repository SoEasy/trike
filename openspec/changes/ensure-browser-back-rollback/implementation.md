# Результат проверки пункта №2

Дефект на проверенных путях не воспроизвёлся; производственный код не изменялся. Драйвер готовит браузерную команду до blocker, при отказе не применяет её и обрабатывает обратный `popstate` как служебный. Прямую обёртку `onBrowserNavigation` драйвер не вызывает.

[Регрессия](../../../packages/history/test/browser-back-rollback.test.ts) проверяет V4 с отказом контролируемого `confirm` и V5 без `retry`: полный снимок, локацию, URL и физическую и логическую позиции после возврата; один blocker, отсутствие уведомлений, `commit` и повторной подготовки; следующий Back и Forward после снятия blocker. Для Multi отдельно проверяется отмена закрытия окна, порядок окон, активное окно и полный снимок, а затем разрешённое закрытие и последующий переход. В модели первый и обратный `popstate` доставляются отдельно.

## Проверки

- `pnpm --filter @trike/history test` — 172 теста прошли; включая `test:types`.
- `pnpm --filter @trike/history typecheck` — успешно.
- `openspec validate ensure-browser-back-rollback --strict` — успешно.
- Реальный браузер: в отдельных свежих сессиях `previous.html` → `blocker.html?guard=none`, Replace, Push `/a`, затем отказ Native Back. Для V4 и V5 после возврата `/a`, index 2, cursor 1, снимок совпадает с исходным и `nativeState.navigationState`; один вызов blocker, событий нет. В V4 контролируемый fixture подтвердил один вызов `confirm`. После снятия блокировки Native Back привёл к `/`, index 1, cursor 0 и одному событию; Forward вернул `/a`, index 2, cursor 1 и два события.

Системный диалог `confirm` не открывался; Multi проверен только моделью. Для произвольных пользовательских store копирование снимков и поведение подготовки этим тестом не подтверждаются. Пересекающиеся вопросы №3, №6, №7, №8 и №17 в это изменение не включены.

## Манифест изменения

- `packages/history/test/browser-back-rollback.test.ts` — постоянная регрессия.
- `openspec/changes/ensure-browser-back-rollback/proposal.md` — исходное предложение.
- `openspec/changes/ensure-browser-back-rollback/design.md` — дизайн и актуальная граница подготовки.
- `openspec/changes/ensure-browser-back-rollback/investigation.md` — исследование и уточнение после №7.
- `openspec/changes/ensure-browser-back-rollback/tasks.md` — выполненные задачи.
- `openspec/changes/ensure-browser-back-rollback/implementation.md` — результаты и ограничения.
- `openspec/PROBLEMS_AUDIT.md` — статус пункта №2.

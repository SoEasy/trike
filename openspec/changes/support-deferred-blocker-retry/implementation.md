## Реализация

V5 blocker получает повтор исходной команды с её аргументами. Каждый вызов заново проходит очередь, подготовку и действующий blocker; публичная функция может вызываться многократно. Браузерный POP удерживает повторы в очереди до завершения служебного возврата курсора. Если blocker или V4 prompt выбрасывает исключение при браузерном POP, драйвер запускает возврат курсора, снимает временный флаг и передаёт ошибку вызывающему коду; ожидающие команды выполняются после возврата. После destroy публичные методы игнорируют повторы. `canLeaveGuard` сохраняет независимый жизненный цикл.

### Миграция

Ранее синхронный `tx.retry()` разрешал текущий переход без снятия блокировки. Теперь обработчик должен сначала вызвать функцию, возвращённую `block`, и затем `tx.retry()`. Без снятия блокировки повтор снова вызывает текущий blocker; безусловный синхронный retry приводит к рекурсии. Снятие блокировки само не запускает переход.

### Проверки

- `pnpm --filter @trike/history test` — тесты пакета и `test:types`.
- `pnpm --filter @trike/history typecheck`.
- `openspec validate support-deferred-blocker-retry --strict`.
- IAB, стенд `http://127.0.0.1:4187/blocker.html`: проверены отказ и повтор при активной блокировке, два повтора после снятия, повтор после другой навигации, replace, браузерные Back и Forward с отложенным и синхронным подтверждением. Адрес совпадал с location, служебные перемещения не создавали событий. Два повтора до bounce через UI не проверялись.
- Модель браузера также проверяет исключение blocker и последующую навигацию для V4 и V5 при Back и Forward.
- Модель браузера проверяет синхронные и отложенные повторы до восстановления, Back и Forward и отдельные операции в очереди. Она доставляет `popstate` отдельной задачей и не заменяет проверку настоящего браузера.
- Фактические операции сравниваются с локальным `history@5.3.0` для push/state, replace и go; различия отсутствующего state нормализуются, поскольку библиотека использует `null`.

### Файлы изменения

- `packages/history/src/trike-history.ts`
- `packages/history/test/deferred-retry.test.ts`
- `packages/history/test/blocker-coverage.test.ts`
- `packages/history/test/prepared-transition.test.ts`
- `packages/history/test/browser/blocker.ts`
- `packages/history/test/browser/blocker.html`
- `packages/history/test/browser/review.ts`
- `openspec/changes/support-deferred-blocker-retry/tasks.md`
- `openspec/changes/support-deferred-blocker-retry/implementation.md`

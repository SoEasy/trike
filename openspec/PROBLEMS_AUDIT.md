# Итог серии изменений Trike — 10 декабря 2026 года

Реализованы 18 changes, всего 103 задачи по `openspec list --json`. Все 18 реализованы агентами Terra и прошли отдельное ревью Terra: замечания исправлены, итог ревью — No findings. Для каждого change отдельный коммит; последний включает эту версию сводки. Основные спеки не синхронизированы, changes не архивированы, push не выполнялся.

Находка №10 закрыта для проверенных модельных сценариев: `go(0)` и недоступный Forward возвращают `false` без событий; логический Back между равными физическими индексами возвращает `true`. Граничный Back при отказе или ожидании гарда возвращает `false`, но немедленно сообщает попытку через `listenNavigation` без `listen`. Принятая синхронная команда ухода возвращает `true`, даже если браузерного назначения нет. `false` в очереди также не гарантирует окончательного отказа. Производственный код для №10 не менялся.

| Change | Коммит |
| --- | --- |
| [pass-target-transition-to-blockers](changes/pass-target-transition-to-blockers/implementation.md) | `fb9ed418d5f1` |
| [fix-transition-blocker-coverage](changes/fix-transition-blocker-coverage/implementation.md) | `ba405cbc9edc` |
| [support-deferred-blocker-retry](changes/support-deferred-blocker-retry/implementation.md) | `974b0c079249` |
| [align-history-v4-blocking-semantics](changes/align-history-v4-blocking-semantics/implementation.md) | `de19743b5151` |
| [allow-void-v4-block-prompts](changes/allow-void-v4-block-prompts/implementation.md) | `cd0e21ff294f` |
| [clean-up-v4-blockers-on-destroy](changes/clean-up-v4-blockers-on-destroy/implementation.md) | `b78911636694` |
| [support-location-object-navigation](changes/support-location-object-navigation/implementation.md) | `c867f03b1ddb` |
| [preserve-pathname-for-search-hash](changes/preserve-pathname-for-search-hash/implementation.md) | `9e446d95e7e8` |
| [support-string-create-href](changes/support-string-create-href/implementation.md) | `16136c65dbff` |
| [harden-window-registry-keys](changes/harden-window-registry-keys/implementation.md) | `da7633e61ff0` |
| [validate-window-prefix-format](changes/validate-window-prefix-format/implementation.md) | `d03f9b1e05c1` |
| [normalize-multi-window-fallback-paths](changes/normalize-multi-window-fallback-paths/implementation.md) | `f00f0ada5591` |
| [declare-history-types-dependency](changes/declare-history-types-dependency/implementation.md) | `e91723f2a973` |
| [verify-service-bounce-url](changes/verify-service-bounce-url/implementation.md) | `5e38b7a1f3ce` |
| [ensure-browser-back-rollback](changes/ensure-browser-back-rollback/implementation.md) | `d290cf7f6638` |
| [verify-prepared-history-positions](changes/verify-prepared-history-positions/implementation.md) | `51ed880f100c` |
| [verify-navigation-event-metadata](changes/verify-navigation-event-metadata/implementation.md) | `ef5919af2326` |
| [verify-navigation-result-semantics](changes/verify-navigation-result-semantics/implementation.md) | Коммит с этой версией сводки |

## Текущие проверки

Полный набор: 176 runtime-тестов, проверка типов, прямой TypeScript линейного демо и сборка прошли. OpenSpec: 103/103 задачи и строгая проверка 22/22 артефактов. Изолированный потребитель свежего tarball проверен в №16.

В IAB проверены сценарии, описанные в implementation соответствующих changes. Системный диалог подтверждения V4 контролировался тестовым стендом; модельные и браузерные проверки не охватывают все браузеры, пользовательскую активацию и BFCache.

Ниже — историческое исследование 9 декабря и промежуточные выводы; состояния в его таблице относятся к тому этапу, а не к текущему результату.

---

# Исследование проблем Trike

Проверен текущий код на основе `2d153fa5bfaa`. Дата: 9 декабря 2026 года.
Источник пунктов — [PROBLEMS.md](../.ai/PROBLEMS.md); исходный файл не изменён.

Для всех 18 пунктов выполнены отдельные исследования агентами `gpt-6.1-terra`, до трёх одновременно в пределах доступных слотов. Затем предложения проверены вместе. Подготовлены 18 отдельных changes: 13 для актуальных полностью или частично проблем и 5 для закрепления уже исправленного поведения регрессионными проверками.

Следующие разделы до раздела реализации описывают результаты исследования и проектные предложения на 9 декабря, а не текущий статус реализации. На тот момент согласовано архитектурное решение №7: обязательный prepareTransition + commit; код, зависимости, тесты, основные спеки и архив исследованием не изменялись. Формулировки и номера строк старого списка местами устарели; актуальные ссылки и ограничения приведены в investigation каждого change.

## Историческая промежуточная сводка реализации

Реализованы и прошли независимую проверку 13 изменений: №3, 5–8, 11–18. Проверочные изменения №2, 4, 9 и 10 остаются в работе.

**№1 закрыт как не воспроизведённый:** постоянная [регрессия](../packages/history/test/service-bounce-url.test.ts) и реальный браузер подтвердили совпадение URL, локации и снимка после двух Back. Порядок действий и наблюдения приведены в [implementation.md](changes/verify-service-bounce-url/implementation.md). Производственное исправление не потребовалось.

## Результаты по пунктам

| № | Состояние | Change | Что установлено |
| --- | --- | --- | --- |
| 1 | Не воспроизвелась | [verify-service-bounce-url](changes/verify-service-bounce-url/proposal.md) | В модели после двух Back URL и логическая локация совпали. Нужна постоянная регрессия исходной последовательности. |
| 2 | Закрыта: не воспроизвелась для встроенных store | [ensure-browser-back-rollback](changes/ensure-browser-back-rollback/implementation.md) | [Регрессия](../packages/history/test/browser-back-rollback.test.ts) проверяет Linear V4/V5 и Multi; браузер подтвердил Linear V4/V5. Пользовательские store требуют отдельной проверки. |
| 3 | Частично актуальна | [fix-transition-blocker-coverage](changes/fix-transition-blocker-coverage/proposal.md) | replace, программный и браузерный Forward обходят blocker; обход подтверждён в модели. Старое утверждение о безусловном пропуске Back на bounce уже не соответствует коду. |
| 4 | Закрыта | [verify-prepared-history-positions](changes/verify-prepared-history-positions/implementation.md) | Модельный [тест](../packages/history/test/guard.test.ts) и браузерная проверка подтвердили Push → Back → Forward по двум позициям и завершение следующей операции. |
| 5 | Подтверждена | [support-location-object-navigation](changes/support-location-object-navigation/proposal.md) | Объект в push/replace вызывает TypeError в V4 и V5. Предложен resolver с различиями версий для pathname, state и формы search/hash. |
| 6 | Подтверждена | [support-deferred-blocker-retry](changes/support-deferred-blocker-retry/proposal.md) | Сохранённый retry после unblock не выполняет переход. Предложено повторять команду с семантикой History V5, включая повторные вызовы. |
| 7 | Подтверждена | [pass-target-transition-to-blockers](changes/pass-target-transition-to-blockers/proposal.md) | Первый push передаёт blocker текущие `/` и POP вместо `/target` и PUSH. Нужен контракт чистой подготовки реальной цели store. |
| 8 | Подтверждена | [align-history-v4-blocking-semantics](changes/align-history-v4-blocking-semantics/proposal.md) | false разрешает переход вопреки History 4.7.2. Уточнены также block() по умолчанию, void и пустая строка. |
| 9 | Закрыта: не воспроизвелась на проверенных путях | [verify-navigation-event-metadata](changes/verify-navigation-event-metadata/implementation.md) | [Регрессии](../packages/history/test/guard.test.ts) проверяют Forward между записями с равными индексами и единственное событие браузерного Back после служебного возврата. |
| 10 | Не воспроизвелась на проверенных путях | [verify-navigation-result-semantics](changes/verify-navigation-result-semantics/proposal.md) | go(0) и недоступный Forward возвращают false. Граничный Back с гардом намеренно отправляет событие попытки; это сохраняется. |
| 11 | Частично актуальна | [preserve-pathname-for-search-hash](changes/preserve-pathname-for-search-hash/proposal.md) | Query/hash теряют текущий pathname. Прежнего расхождения URL и location в модели уже нет: оба получают корень. Пустая строка различается в V4 и V5. |
| 12 | Подтверждена | [support-string-create-href](changes/support-string-create-href/proposal.md) | Строковый createHref использует String.search как поле пути. Предложен отдельный строковый путь сериализации без навигационного resolver. |
| 13 | Частично актуальна | [normalize-multi-window-fallback-paths](changes/normalize-multi-window-fallback-paths/proposal.md) | Неизвестный префикс теряет первый сегмент. Драйвер уже использует currentLocation store, поэтому старое расхождение адресов не подтверждено. |
| 14 | Подтверждена | [harden-window-registry-keys](changes/harden-window-registry-keys/proposal.md) | constructor, toString и __proto__ ошибочно считаются существующими окнами; снимок также теряет собственный __proto__. |
| 15 | Подтверждена | [allow-void-v4-block-prompts](changes/allow-void-v4-block-prompts/proposal.md) | TypeScript-проверка линейного демо воспроизводит TS2769 из-за отсутствующего void в callback V4. |
| 16 | Подтверждена структурно | [declare-history-types-dependency](changes/declare-history-types-dependency/proposal.md) | Публичный dist/index.d.ts импортирует history, но пакет объявляет его только как devDependency. Изолированная установка tarball в исследовании не запускалась. |
| 17 | Подтверждена | [clean-up-v4-blockers-on-destroy](changes/clean-up-v4-blockers-on-destroy/proposal.md) | В модели V4 продолжает обрабатывать beforeunload после destroy; контроль V5 очищается. |
| 18 | Подтверждена | [validate-window-prefix-format](changes/validate-window-prefix-format/proposal.md) | Окно a/b и переход /a/b/details дают /a/b/b/details. Предложены проверка одного сегмента и атомарный отказ несовместимого снимка. |

## Что находится в changes

Каждый change содержит `proposal.md`, `design.md`, `tasks.md` и `investigation.md`. Для актуальных проблем добавлены дельты спецификаций с проверяемыми сценариями. Для №1, №2, №4, №9 и №10 установлен `skip_specs: true`: существующее поведение уже покрыто основными требованиями, поэтому повторное изменение продукта не предлагается. Их задачи — постоянные целевые регрессии и проверка в браузере.

На дату исследования готовность артефактов означала готовность плана к рассмотрению; задачи реализации тогда не были отмечены выполненными.

## Зависимости и порядок реализации

1. Блокировки: №7 вводит конкретную чистую подготовку `prepareTransition` и одноразовый внутренний commit; затем №3 расширяет охват blocker на все логические переходы; №6 повторяет исходную команду и заново готовит план. №8, №15 и №17 исправляют соответственно V4-решение, типы и очистку; их можно реализовать отдельно, согласовав общие участки кода.
2. Адреса: №5 и №11 должны использовать один resolver с явными различиями V4/V5. №12 занимается сериализацией href и не должен разрешать адрес как навигацию.
3. Многоконное хранилище: №14 устраняет небезопасные ключи реестра, №18 задаёт проверку формата префиксов, №13 сохраняет неизвестный локальный путь. Они меняют близкие методы, но имеют разные требования и регрессии.
4. Упаковка №16 независима: объявить обычную зависимость history 5.3.0 и проверить свежий tarball вне workspace, в том числе рядом с history 4 у потребителя.
5. Проверочные changes №1, №2, №4, №9 и №10 можно закрывать постоянными регрессиями без повторного исправления уже работающей ветки. После интеграции блокировок повторить их, чтобы сохранить текущие гарантии.

Для №7 **принят обязательный prepareTransition + commit с breaking-изменением интерфейса store**. Владелец проекта подтвердил, что библиотекой ещё никто не пользуется, поэтому переходные адаптеры и fallback прежнего интерфейса не нужны. Драйвер и поставляемые store обновляются совместно; методы on* сохраняются для прямых операций с немедленным применением.

Публичный `retry()` из №6 допускает повторные и поздние вызовы по History V5; одноразовость внутреннего commit не делает его одноразовым. Текущий синхронный шаблон `retry()` при оставшемся blocker расходится с History: в предложении приложение сначала вызывает `unblock`, затем retry. Потребуется обновление использующего старый шаблон браузерного стенда.

При интеграции №13 выбирается сохранение полного неизвестного пути в активном окне; инициализация остаётся отдельной политикой. №18 предлагает отклонять несовместимый снимок атомарно и мигрировать его явно, без молчаливого удаления или переименования окон.

## Доказательства и ограничения

Эксперименты выполнялись на текущих исходниках в памяти либо временными тестами, удалёнными после запуска. Для API-сравнения использованы установленные History **4.7.2** линейного демо и **5.3.0** корневого проекта. Дополнительно установленная 4.10.1 не считается версией демо. Подробные команды и результаты находятся в investigation соответствующих changes.

Агенты запускали существующие наборы тестов и целевые проверки. Проверка типов линейного демо ожидаемо завершилась TS2769 из №15. Свежая сборка и изолированная установка пакета для №16 не выполнялись; вывод основан на манифесте, исходниках и текущем dist, который может отставать от исходников.

Реальный браузер в этой серии исследований не запускался. Модель не доказывает особенности пользовательской активации, свайпов, восстановления вкладки и BFCache. Соответствующие проверки включены в задачи; для них использовать `pnpm dev:history-test` и встроенный браузер.

Прежняя итоговая оценка в PROBLEMS о почти полном отсутствии тестов драйвера устарела: сейчас в пакете есть guard, compatibility и review-regressions, хотя некоторые целевые проверки ещё нужны.

## Итоговая проверка артефактов

`openspec validate --all --strict --json`: **22/22 успешно** — 18 changes и 4 основные спеки, ошибок нет. У всех changes обязательные артефакты имеют статус done; specs пяти проверочных изменений явно skipped. Дополнительная проверка MODIFIED-требований не обнаружила потерянных имён прежних сценариев.

На этапе исследования 9 декабря SHA-256 всех 77 отслеживаемых файлов и исходного PROBLEMS совпали со снимком начала исследования. На этом этапе HEAD и индекс не изменились. Новые файлы ограничены 18 каталогами changes и этой сводкой; staging, коммит, синхронизация основных спек и архивирование не выполнялись.

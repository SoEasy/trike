# Реализация

При push и replace неизвестный первый сегмент сохраняется в полном локальном pathname активного окна. Известный префикс выбирает окно и снимается один раз; `/` остаётся локальным корнем. При проекции относительного локального пути между ним и префиксом добавляется разделитель; разрешение пути относительно текущей локации не вводится. `initialize` сохраняет прежнюю отдельную политику. Поля локации и правила истории не изменены; подготовленный переход использует ту же реализацию на копии состояния.

## Проверки

- `pnpm test` — 168 тестов пройдены, включая `test:types`; сборки демо выполнены. API Extractor и React выдали предупреждения, не прерывающие выполнение.
- `pnpm typecheck` — успешно.
- `openspec validate normalize-multi-window-fallback-paths --strict` — успешно.
- Тесты покрывают прямые операции и подготовку с абсолютными и относительным путями, метаданные, историю обоих окон, усечение и сохранение forward, инициализацию и модель браузера с восстановлением снимка. Драйвер push и replace также проверен с относительным путём. Существующий тест blocker проверяет скорректированный путь.

Проверка реального браузера не выполнялась. Снимки, в которых сегмент был потерян ранее, не восстанавливают его автоматически.

## Согласование и синхронизация

Проверка наличия окна остаётся через собственные ключи реестра; валидация префиксов и восстановленных снимков не изменена. Delta-спецификация готова к последующей синхронизации: при ней нужно объединить границы fallback с правилами безопасных ключей и допустимого формата префикса. Основная спецификация сейчас не синхронизирована, поскольку архивирование не поручено.

## Манифест change

- `packages/history/src/multi-navigation-store.ts`
- `packages/history/test/multi-fallback.test.ts`
- `packages/history/test/prepared-transition.test.ts`
- `openspec/changes/normalize-multi-window-fallback-paths/.openspec.yaml`
- `openspec/changes/normalize-multi-window-fallback-paths/proposal.md`
- `openspec/changes/normalize-multi-window-fallback-paths/design.md`
- `openspec/changes/normalize-multi-window-fallback-paths/investigation.md`
- `openspec/changes/normalize-multi-window-fallback-paths/tasks.md`
- `openspec/changes/normalize-multi-window-fallback-paths/specs/trike-multi-navigation-store/spec.md`
- `openspec/changes/normalize-multi-window-fallback-paths/implementation.md`

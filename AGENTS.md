# formulla

## Язык

Правила выбора языка для кода, комментариев, документации и общения — в
[.ai/LANG_PREF.md](.ai/LANG_PREF.md). Кратко: **код** — на английском, **комментарии и
документация** — на русском, **commit messages** — на русском, **общение с пользователем** — на русском.
Персональные предпочтения по языку общения лежат в `.ai/LANG_PREF.local.md` (он в `.gitignore`);
если файла нет — настрой скиллом **`/lang-pref`** ([.agents/skills/lang-pref/SKILL.md](.agents/skills/lang-pref/SKILL.md)).

## Браузерный тестовый стенд

Для запуска стенда из `packages/history/test/browser` используй из корня проекта
`pnpm dev:history-test`. Стартовая страница: `http://127.0.0.1:4187/previous.html`.

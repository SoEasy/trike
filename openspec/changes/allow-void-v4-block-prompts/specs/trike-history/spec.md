## ADDED Requirements

### Requirement: Совместимость типа V4 prompt

Публичный V4 `block` ДОЛЖЕН (SHALL) принимать callback с результатом `void` наряду с ранее поддерживаемыми результатами `string`, `boolean` и `null`. Интерфейс истории V4 ДОЛЖЕН (SHALL) быть присваиваем типу истории, ожидаемому React Router 5 при установленных типах History 4.

#### Scenario: Callback без возвращаемого значения

- **WHEN** TypeScript-потребитель передаёт в V4 `block` функцию `(location, action) => {}`
- **THEN** проверка типов принимает вызов без приведения типов

#### Scenario: История передаётся Router

- **WHEN** TypeScript-потребитель передаёт историю V4 в свойство `history` компонента React Router 5 `Router`
- **THEN** проверка типов принимает присваивание без приведения типов

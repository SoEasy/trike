# trike

A JavaScript routing library with easy navigation control and monitoring.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.5-blue)](https://www.typescriptlang.org/)

## Overview

**trike** is a browser history wrapper that solves common problems with the standard History API:

- Detecting navigation direction (back/forward) on popstate events
- Preventing users from leaving the site via the back button (`canLeaveGuard` option)
- Persisting and restoring navigation history on page refresh/tab restore
- Full compatibility with `react-router` via the `history` package interface

## Installation

```bash
# Using pnpm
pnpm add @trike/history

# Using npm
npm install @trike/history

# Using yarn
yarn add @trike/history
```

### Available Packages

- **[@trike/history](packages/history)** - Core browser history driver, NavigationStore contract, and linear store

## Quick Start

```typescript
import {
  createLinearNavigationStore,
  createTrikeHistory
} from '@trike/history';

// Хранилище управляет логическими записями.
const navigationStore = createLinearNavigationStore();

// Гард запрещает уход назад за начало логической истории.
const history = createTrikeHistory(navigationStore, undefined, {
  canLeaveGuard: () => false,
});

// Use like standard history
history.push('/dashboard');
history.replace('/settings');
history.back();

// Listen to navigation events with direction info
history.listenNavigation((event) => {
  console.log(event.direction); // 'forward' | 'back' | 'replace'
  console.log(event.source);    // 'programmatic' | 'browser'
  console.log(event.from.location, event.to.location);
});
```

## Core Concepts

### The Problem

Browser's `popstate` event doesn't indicate navigation direction. When user clicks back or forward button, you only get
a POP action without knowing which way they went.

### The Solution

Trike maintains a virtual stack of 1-3 entries in browser history with indices `{ index: 1 | 2 | 3 }`. By tracking the
current index, it determines navigation direction. The actual navigation history is stored by a replaceable
`NavigationStore` and persisted to browser state as `navigationState`.

### Architecture

- **TrikeHistory** — wrapper over `window.history`, implements `History` interface from the `history` package
- **NavigationStore** — stores application navigation frames and decides the target location for push/replace/go
- **LinearNavigationStore** — default linear implementation shipped from `@trike/history`

## Examples

### With React Router

```typescript
import {createLinearNavigationStore, createTrikeHistory} from '@trike/history';
import {Router} from 'react-router-dom';

const navigationStore = createLinearNavigationStore();
const history = createTrikeHistory(navigationStore, 4, {
  canLeaveGuard: () => false,
});

function App() {
  return (
    <Router history = {history} >
      {/* your routes */}
      < /Router>
  );
}
```

### Navigation with Direction Detection

```typescript
history.listenNavigation((event) => {
  if (event.direction === 'back' && event.source === 'browser') {
    // User clicked browser's back button
    analytics.track('browser_back_navigation');
  }
});
```

### Blocking Navigation

```typescript
// Block navigation with confirmation prompt
const unblock = history.blockV4('You have unsaved changes. Leave anyway?');

// Later, remove the block
unblock();
```

## API Reference

### History Package (@trike/history)

#### `createLinearNavigationStore()`

Создаёт хранилище логической истории без глобальных опций ухода с сайта.

#### `createTrikeHistory(navigationStore, version?, options?)`

Создаёт драйвер History V4 или V5 (по умолчанию V5). Необязательный
`options.canLeaveGuard: () => boolean | Promise<boolean>` управляет уходом назад
за начало логической истории. Без гарда уход разрешён.

Миграция прежнего `canLeaveBack` и поведение асинхронной проверки описаны в
[руководстве по canLeaveGuard](docs/CAN_LEAVE_GUARD.md).

**Navigation Methods:**

- `push(path, state?)` — navigate to a new location
- `replace(path, state?)` — replace current location
- `back()` / `goBack()` — go back (returns `boolean` indicating success)
- `forward()` / `goForward()` — go forward (returns `boolean`)
- `go(n)` — go n steps (returns `boolean`)

**Listeners:**

- `listen(listener)` — standard history listener
- `listenNavigation(listener)` — rich event listener with direction/source info

**Other:**

- `blockV4(prompt?)` — block navigation with optional confirmation message
- `createHref(location)` — create URL string from location
- `destroy()` — cleanup listeners

## TypeScript Support

trike is built with TypeScript and provides full type safety

## Testing

Trike includes comprehensive tests using Vitest:

```bash
# Run all tests
pnpm test

# Run tests for specific package
pnpm --filter @trike/history test

# Watch mode
pnpm test:watch
```

Браузерный тестовый стенд запускается из корня проекта:

```bash
pnpm dev:history-test
```

После запуска откройте [стартовую страницу стенда](http://127.0.0.1:4187/previous.html).

## Development

### Monorepo Structure

```
trike/
├── packages/
│   └── history/                # History library
├── apps/
│   └── dev-app/                # Demo application (Preact)
├── configs/                    # Shared configurations
└── .changeset/                 # Changesets for versioning
```

### Build and Development

```bash
# Install dependencies
pnpm install

# Build all packages
pnpm build

# Build specific package
pnpm --filter @trike/history build

# Run demo app
pnpm --filter dev-app dev

# Run linter
pnpm lint

# Type check
pnpm typecheck

# Format code
pnpm format
```

### Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run tests and linters: `pnpm test && pnpm lint && pnpm typecheck`
5. Create a changeset: `pnpm changeset`
6. Submit a pull request

## Requirements

- **Node.js**: >= 18
- **TypeScript**: >= 5.0
- **Module format**: ESM only
- **Target**: ES5 (transpiled output)

## Browser Compatibility

Trike works in all modern browsers.

## License

MIT License - see [LICENSE](LICENSE) file for details.

## Credits

Developed by [Vladimir Sannikov](https://github.com/SoEasy)

## Links

- [GitHub Repository](https://github.com/SoEasy/trike)
- [Issue Tracker](https://github.com/SoEasy/trike/issues)
- [Architecture Documentation](.claude/PROJECT.md)
- [Code Style Guide](.claude/CODESTYLE.md)

---

**Built with ❤️ using TypeScript**

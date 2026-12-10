import type { Action, Blocker, History as LibHistory, Listener, Location, To } from 'history';

export type TLocationDestinationV4 = string | (Partial<Location> & { state?: unknown });

// Гард вызывается только при попытке Back за начало логической истории.
export type TCanLeaveGuard = () => boolean | Promise<boolean>;

export type TTrikeHistoryOptions = {
  canLeaveGuard?: TCanLeaveGuard;
};

// Поддерживаемые версии History
export type THistoryVersion = 4 | 5;

// Обработчик V4: (location, action) => void
export type TListenerV4 = (location: Location, action: Action) => void;

// Обработчик V5 уже определён типом Listener в пакете history
// Сигнатура Listener: ({ location, action }) => void
export type TListenerV5 = Listener;

// Блокировка V4 допускает функцию без возвращаемого значения.
export type TBlockPromptV4 =
  | string
  | boolean
  | null
  | ((location: Location, action: Action) => string | boolean | null | void);

// Обработчик блокировки V5 уже определён типом Blocker в пакете history
// Сигнатура Blocker: (tx: { action, location, retry() }) => void
export type TBlockerV5 = Blocker;

// TODO: переработать
// Значения индекса в стеке истории Trike
export type TTrikeIndex = 1 | 2 | 3;

// ============================================
// Типы хранилища навигации
// ============================================

export type TNavigationStoreState = object;

// Результат хранилища навигации при push/replace
export type TNavigationStorePushResult<S extends TNavigationStoreState = TNavigationStoreState> = {
  navigationState: S;
};

// Результат хранилища навигации при go или браузерном переходе
export type TNavigationStoreGoResult<S extends TNavigationStoreState = TNavigationStoreState> = {
  navigationState: S;
  targetLocation: Location;
  // На сколько шагов фактически сдвинулся курсор хранилища навигации
  actualDelta: number;
};

// Устаревший или уже применённый план нельзя коммитить.
export class StaleNavigationTransitionError extends Error {}

// Команда определяет переход, который хранилище готовит без мутации.
export type TNavigationStoreCommand =
  | { type: 'push'; location: Location }
  | { type: 'replace'; location: Location }
  | { type: 'go'; n: number; fromIndex: TTrikeIndex }
  | { type: 'browser'; fromIndex: TTrikeIndex; toIndex: TTrikeIndex };

export type TPreparedNavigationTransition<S extends TNavigationStoreState = TNavigationStoreState> = {
  targetLocation: Location;
  actualDelta: number;
  commit(): TNavigationStorePushResult<S> | TNavigationStoreGoResult<S>;
};

// Интерфейс хранилища навигации
export interface ITrikeNavigationStore<S extends TNavigationStoreState = TNavigationStoreState> {
  // Подготовка чистая; commit одноразов и отклоняет устаревший план.
  prepareTransition(command: TNavigationStoreCommand): TPreparedNavigationTransition<S>;

  // Вызывается при push: добавляет запись и удаляет записи после курсора
  onPush(location: Location): TNavigationStorePushResult<S>;

  // Вызывается при replace: обновляет текущую запись
  onReplace(location: Location): TNavigationStorePushResult<S>;

  // Вызывается при программном переходе go(n)
  onGo(n: number, fromIndex: TTrikeIndex): TNavigationStoreGoResult<S>;

  // Вызывается при браузерном переходе: popstate без программной навигации
  onBrowserNavigation(fromIndex: TTrikeIndex, toIndex: TTrikeIndex): TNavigationStoreGoResult<S>;

  // Восстанавливает сессию из состояния браузерной истории
  resumeSession(state: S): void;

  // Инициализирует хранилище начальной локацией
  initialize(location: Location): TNavigationStorePushResult<S>;

  // Свойства для чтения
  readonly currentLocation: Location;
  readonly navigationState: S;
  readonly canGoBack: boolean;
  // Любое доступное логическое действие Back; без свойства драйвер использует canGoBack.
  readonly canHandleBack?: boolean;
  readonly canGoForward: boolean;
}

// Внутреннее состояние, сохраняемое в браузерной истории
export type TTrikeInternalState = {
  index: TTrikeIndex;
  navigationState?: TNavigationStoreState;
  driverState?: { maxIndex: TTrikeIndex };
};

// Направление навигации
export type TNavigationDirection = 'forward' | 'back' | 'replace';

// Источник навигации
export type TNavigationSource = 'programmatic' | 'browser';

// Расширенное событие навигации
export type TNavigationEvent = {
  from: {
    index: TTrikeIndex;
    location: Location;
  };
  to: {
    index: TTrikeIndex;
    location: Location;
  };
  direction: TNavigationDirection;
  source: TNavigationSource;
  action: Action;
};

// Обработчик события навигации
export type TNavigationListener = (event: TNavigationEvent) => void;

// Результат методов навигации: показывает, произошёл ли переход
export type TNavigationResult = boolean;

// Базовый интерфейс History без listen/block, которые зависят от версии
interface ITrikeHistoryBase
  extends Omit<LibHistory, 'go' | 'goBack' | 'goForward' | 'back' | 'forward' | 'listen' | 'block' | 'push' | 'replace'> {
  // Методы навигации переопределены для возврата результата
  go(n: number): TNavigationResult;
  goBack(): TNavigationResult;
  back(): TNavigationResult;
  goForward(): TNavigationResult;
  forward(): TNavigationResult;

  // Дополнительные методы
  listenNavigation(listener: TNavigationListener): () => void;
  syncNavigationState(): void;

  // Свойства Trike
  readonly currentIndex: TTrikeIndex;

  // Освобождение ресурсов
  destroy(): void;
}

// Интерфейс History V4: listen(location, action), block(prompt)
export interface ITrikeHistoryV4 extends ITrikeHistoryBase {
  length: number;
  push(to: TLocationDestinationV4, state?: unknown): void;
  replace(to: TLocationDestinationV4, state?: unknown): void;
  listen(listener: TListenerV4): () => void;
  block(prompt?: TBlockPromptV4): () => void;
}

// Интерфейс History V5: listen({ location, action }), block(blocker)
export interface ITrikeHistoryV5 extends ITrikeHistoryBase {
  push(to: To, state?: unknown): void;
  replace(to: To, state?: unknown): void;
  listen(listener: TListenerV5): () => void;
  block(blocker: TBlockerV5): () => void;
}

// Вспомогательный тип для выбора интерфейса по версии
export type TTrikeHistoryByVersion<V extends THistoryVersion> = V extends 4 ? ITrikeHistoryV4 : ITrikeHistoryV5;

export { StaleNavigationTransitionError } from './types';
export { TrikeHistory, createTrikeHistory } from './trike-history';
export { LinearNavigationStore, createLinearNavigationStore } from './linear-navigation-store';
export type { TLinearNavigationEntry, TLinearNavigationState } from './linear-navigation-store';
export { MultiNavigationStore, createMultiNavigationStore } from './multi-navigation-store';
export type {
  TCreateMultiNavigationWindowOptions,
  TMultiNavigationEntry,
  TMultiNavigationState,
  TMultiNavigationStoreOptions,
  TMultiNavigationWindowState,
} from './multi-navigation-store';

// Типы
export type {
  // Типы версий
  THistoryVersion,
  TCanLeaveGuard,
  TTrikeHistoryOptions,
  TTrikeHistoryByVersion,
  // Типы для V4
  TListenerV4,
  TBlockPromptV4,
  TLocationDestinationV4,
  ITrikeHistoryV4,
  // Типы для V5
  TListenerV5,
  TBlockerV5,
  ITrikeHistoryV5,
  // Общие типы
  TTrikeIndex,
  TTrikeInternalState,
  TNavigationEvent,
  TNavigationListener,
  TNavigationDirection,
  TNavigationSource,
  TNavigationResult,
  // Типы хранилища навигации
  TNavigationStoreCommand,
  TPreparedNavigationTransition,
  TNavigationStoreState,
  TNavigationStorePushResult,
  TNavigationStoreGoResult,
  ITrikeNavigationStore,
} from './types';

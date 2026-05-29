export { TrikeHistory, createTrikeHistory } from './trike-history';
export { LinearNavigationStore, createLinearNavigationStore } from './linear-navigation-store';
export type {
  TLinearNavigationEntry,
  TLinearNavigationState,
  TLinearNavigationStoreOptions,
} from './linear-navigation-store';
export { MultiNavigationStore, createMultiNavigationStore } from './multi-navigation-store';
export type {
  TCreateMultiNavigationWindowOptions,
  TMultiNavigationEntry,
  TMultiNavigationState,
  TMultiNavigationStoreOptions,
  TMultiNavigationWindowState,
} from './multi-navigation-store';

// Types
export type {
  // Version types
  THistoryVersion,
  TTrikeHistoryByVersion,
  // V4 specific
  TListenerV4,
  TBlockPromptV4,
  ITrikeHistoryV4,
  // V5 specific
  TListenerV5,
  TBlockerV5,
  ITrikeHistoryV5,
  // Common
  TTrikeIndex,
  TTrikeInternalState,
  TNavigationEvent,
  TNavigationListener,
  TNavigationDirection,
  TNavigationSource,
  TNavigationResult,
  // Navigation store types
  TNavigationStoreState,
  TNavigationStorePushResult,
  TNavigationStoreGoResult,
  ITrikeNavigationStore,
} from './types';

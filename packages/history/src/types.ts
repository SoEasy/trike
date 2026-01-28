import type { Action, Blocker, Listener, Location, History as LibHistory } from 'history';

// History version support
export type THistoryVersion = 4 | 5;

// V4 listener: (location, action) => void
export type TListenerV4 = (location: Location, action: Action) => void;

// V5 listener: already defined as Listener in 'history' package
// Listener = ({ location, action }) => void
export type TListenerV5 = Listener;

// V4 blocker: string | boolean | ((location, action) => string | boolean | null)
export type TBlockPromptV4 =
  | string
  | boolean
  | null
  | ((location: Location, action: Action) => string | boolean | null);

// V5 blocker: already defined as Blocker in 'history' package
// Blocker = (tx: { action, location, retry() }) => void
export type TBlockerV5 = Blocker;

// TODO refactor
// Index values for the trike history stack
export type TTrikeIndex = 1 | 2 | 3;

// ============================================
// Controller types
// ============================================

// Entry in controller's history
export type TControllerEntry = {
  location: Location;
};

// Controller state for serialization to browser history state
export type TControllerState = {
  entries: Array<TControllerEntry>;
  cursor: number;
};

// Response from controller on push/replace
export type TControllerPushResult = {
  controllerState: TControllerState;
};

// Response from controller on go/navigation
export type TControllerGoResult = {
  controllerState: TControllerState;
  targetLocation: Location;
  // How many steps the controller cursor actually moved
  actualDelta: number;
  // Target browser history index
  targetIndex: TTrikeIndex;
  // Should leave the site (after saving state at index=1)
  shouldLeaveSite: boolean;
};

// Controller options
export type TControllerOptions = {
  canLeaveBack?: boolean; // default: false
};

// Controller interface
export interface ITrikeLocationController {
  // Called on push (adds entry, removes entries after cursor)
  onPush(location: Location): TControllerPushResult;

  // Called on replace (updates current entry)
  onReplace(location: Location): TControllerPushResult;

  // Called on programmatic go(n) navigation
  onGo(n: number, fromIndex: TTrikeIndex): TControllerGoResult;

  // Called on browser navigation (popstate without programmatic navigation)
  onBrowserNavigation(fromIndex: TTrikeIndex, toIndex: TTrikeIndex): TControllerGoResult;

  // Should TrikeHistory create a blocking entry?
  shouldCreateBlockingEntry(): boolean;

  // Resume session from browser state
  resumeSession(state: TControllerState): void;

  // Initialize with initial location
  initialize(location: Location): TControllerPushResult;

  // Getters
  readonly currentLocation: Location;
  readonly canGoBack: boolean;
  readonly canGoForward: boolean;
}

// Internal state stored in browser history
export type TTrikeInternalState = {
  index: TTrikeIndex;
  extra?: {
    controller: TControllerState;
  };
};

// Navigation direction
export type TNavigationDirection = 'forward' | 'back' | 'replace';

// Navigation source
export type TNavigationSource = 'programmatic' | 'browser';

// Rich navigation event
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

// Navigation event listener
export type TNavigationListener = (event: TNavigationEvent) => void;

// Return type for navigation methods - indicates if navigation actually happened
export type TNavigationResult = boolean;

// Base History interface without listen/block (version-specific)
interface ITrikeHistoryBase
  extends Omit<LibHistory, 'go' | 'goBack' | 'goForward' | 'back' | 'forward' | 'listen' | 'block'> {
  // Navigation methods overridden for getting result
  go(n: number): TNavigationResult;
  goBack(): TNavigationResult;
  back(): TNavigationResult;
  goForward(): TNavigationResult;
  forward(): TNavigationResult;

  // Extended methods
  listenNavigation(listener: TNavigationListener): () => void;

  // Trike-specific
  readonly currentIndex: TTrikeIndex;

  // Cleanup
  destroy(): void;
}

// V4 History interface: listen(location, action), block(prompt)
export interface ITrikeHistoryV4 extends ITrikeHistoryBase {
  length: number;
  listen(listener: TListenerV4): () => void;
  block(prompt?: TBlockPromptV4): () => void;
}

// V5 History interface: listen({ location, action }), block(blocker)
export interface ITrikeHistoryV5 extends ITrikeHistoryBase {
  listen(listener: TListenerV5): () => void;
  block(blocker: TBlockerV5): () => void;
}

// Type helper to get correct interface by version
export type TTrikeHistoryByVersion<V extends THistoryVersion> = V extends 4 ? ITrikeHistoryV4 : ITrikeHistoryV5;

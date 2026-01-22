import type { Action, Location, History as LibHistory } from 'history';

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

// Response from controller on back/forward navigation
export type TControllerNavigateResult = {
  allowToChangeIndex: boolean;
  controllerState: TControllerState;
  targetLocation: Location | null;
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

  // Called on back navigation (popstate)
  onNavigateBack(from: TTrikeIndex): TControllerNavigateResult;

  // Called on forward navigation (popstate)
  onNavigateForward(): TControllerNavigateResult;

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

// Extended History interface with navigation events
export interface ITrikeHistory extends Omit<LibHistory, 'go' | 'goBack' | 'goForward' | 'back' | 'forward'> {
  // Navigation methods is overrode for getting result
  go(n: number): TNavigationResult;
  goBack(): TNavigationResult;
  back(): TNavigationResult;
  goForward(): TNavigationResult;
  forward(): TNavigationResult;

  // Extended methods
  listenNavigation(listener: TNavigationListener): () => void;

  // Trike-specific
  readonly currentIndex: TTrikeIndex;
}

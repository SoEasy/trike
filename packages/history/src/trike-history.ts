import { Action, type Location } from 'history';
import type {
  ITrikeHistoryV4,
  ITrikeHistoryV5,
  ITrikeNavigationStore,
  TBlockerV5,
  TBlockPromptV4,
  TNavigationStoreGoResult,
  TNavigationStoreState,
  THistoryVersion,
  TListenerV4,
  TListenerV5,
  TNavigationDirection,
  TNavigationEvent,
  TNavigationListener,
  TNavigationResult,
  TNavigationSource,
  TTrikeHistoryByVersion,
  TTrikeIndex,
} from './types';
import {
  createLocationFromWindowUrl,
  createPath,
  createTrikeState,
  generateKey,
  getNextIndex,
  isTrikeState,
  parsePath,
  shouldReplace,
} from './utils';

export class TrikeHistory<
  S extends TNavigationStoreState = TNavigationStoreState,
  V extends THistoryVersion = 5,
> {
  // Public readonly properties from History interface (getters is below)
  private _action: Action = Action.Pop;
  private _location: Location;

  // Version of history package
  private readonly version: V;

  // Internal state
  private _currentIndex: TTrikeIndex;
  public readonly navigationStore: ITrikeNavigationStore<S>;

  // Listeners for V4: (location, action) => void
  private readonly listenersV4 = new Set<TListenerV4>();
  // Listeners for V5: ({ location, action }) => void
  private readonly listenersV5 = new Set<TListenerV5>();
  // Custom listeners for rich event
  private readonly navigationListeners = new Set<TNavigationListener>();

  // Navigation tracking
  // flag indicates programm navigation
  private isNavigating = false;
  private previousIndex: TTrikeIndex | null = null;
  private previousLocation: Location | null = null;

  // Flag to ignore popstate during bounce-back from index 1
  private isBouncingBack = false;
  private bouncingBackData: TNavigationStoreGoResult<S> | null = null;

  // Result from onGo for programmatic navigation (used in handlePopState)
  private pendingGoResult: TNavigationStoreGoResult<S> | null = null;

  // Flag for lazy initialization of blocking entry
  private hasBlockingEntry = false;

  // Block handling for V4 (prompt-based)
  private blockPromptV4: TBlockPromptV4 = null;

  // Block handling for V5 (blocker function)
  private blockerV5: TBlockerV5 | null = null;
  private unblockV5: (() => void) | null = null;

  // Public versioned methods bound in constructor
  public listen: V extends 4 ? ITrikeHistoryV4['listen'] : ITrikeHistoryV5['listen'];
  public block: V extends 4 ? ITrikeHistoryV4['block'] : ITrikeHistoryV5['block'];

  constructor(navigationStore: ITrikeNavigationStore<S>, version: V = 5 as V) {
    this.navigationStore = navigationStore;
    this.version = version;

    // Bind versioned methods
    if (version === 4) {
      this.listen = this.listenV4 as typeof this.listen;
      this.block = this.blockV4 as typeof this.block;
    } else {
      this.listen = this.listenV5 as typeof this.listen;
      this.block = this.blockV5 as typeof this.block;
    }

    // Check if we're restoring from a previous session
    const currentState: unknown = window.history.state;

    if (isTrikeState(currentState) && currentState.navigationState) {
      // Restore from existing state
      this._currentIndex = currentState.index;

      // Restore navigation store state
      this.navigationStore.resumeSession(currentState.navigationState as S);

      // Get location from navigation store
      this._location = this.navigationStore.currentLocation;

      // Mark blocking entry as already present if index >= 2
      this.hasBlockingEntry = currentState.index >= 2;
    } else {
      // Fresh start - initialize with index 1
      this._currentIndex = 1;

      // Create initial location from URL
      const initialLocation = createLocationFromWindowUrl(window.location);

      // Initialize navigation store
      const result = this.navigationStore.initialize(initialLocation);

      this._location = this.navigationStore.currentLocation;

      const initialState = createTrikeState(1, result.navigationState);
      window.history.replaceState(initialState, '', createPath(this._location));
    }

    // Add popstate handler
    window.addEventListener('popstate', this.handlePopState);
  }

  // Public getters
  get length(): number {
    return window.history.length;
  }

  get action(): Action {
    return this._action;
  }

  get location(): Location {
    return this._location;
  }

  get currentIndex(): TTrikeIndex {
    return this._currentIndex;
  }

  // Navigation methods
  // eslint-disable-next-line
  push = (path: string, state?: any): void => {
    this.ensureBlockingEntry();

    if (this.hasActiveBlocker()) {
      if (!this.confirmNavigation()) {
        return;
      }
    }

    this.savePreviousState();
    this.isNavigating = true;

    const pathParts = parsePath(path);
    const newLocation: Location = {
      pathname: pathParts.pathname || '/',
      search: pathParts.search || '',
      hash: pathParts.hash || '',
      key: generateKey(),
      state,
    };

    // Notify navigation store about push
    const navigationResult = this.navigationStore.onPush(newLocation);

    if (shouldReplace(this._currentIndex)) {
      // At max index, use replace instead of push
      const trikeState = createTrikeState(3, navigationResult.navigationState);
      window.history.replaceState(trikeState, '', path);
      this._action = Action.Replace;
    } else {
      // Normal push
      const newIndex = getNextIndex(this._currentIndex);
      const trikeState = createTrikeState(newIndex, navigationResult.navigationState);
      window.history.pushState(trikeState, '', path);
      this._currentIndex = newIndex;
      this._action = Action.Push;
    }

    this._location = newLocation;
    this.notifyListeners('forward', 'programmatic');
    this.isNavigating = false;
  };

  // eslint-disable-next-line
  replace = (path: string, state?: any): void => {
    this.ensureBlockingEntry();
    this.savePreviousState();
    this.isNavigating = true;

    const pathParts = parsePath(path);
    const newLocation: Location = {
      pathname: pathParts.pathname || '/',
      search: pathParts.search || '',
      hash: pathParts.hash || '',
      key: generateKey(),
      state,
    };

    // Notify navigation store about replace
    const navigationResult = this.navigationStore.onReplace(newLocation);

    const trikeState = createTrikeState(this._currentIndex, navigationResult.navigationState);
    window.history.replaceState(trikeState, '', path);

    this._location = newLocation;
    this._action = Action.Replace;

    this.notifyListeners('replace', 'programmatic');
    this.isNavigating = false;
  };

  syncNavigationState = (): void => {
    this.savePreviousState();
    this._location = this.navigationStore.currentLocation;
    this._action = Action.Replace;

    const trikeState = createTrikeState(this._currentIndex, this.navigationStore.navigationState);
    window.history.replaceState(trikeState, '', createPath(this._location));

    this.notifyListeners('replace', 'programmatic');
  };

  go = (n: number): TNavigationResult => {
    if (n === 0) {
      return false;
    }
    this.ensureBlockingEntry();

    if (this.hasActiveBlocker() && n < 0) {
      if (!this.confirmNavigation()) {
        return false;
      }
    }

    this.savePreviousState();
    this.isNavigating = true;

    // Ask navigation store about navigation
    const result = this.navigationStore.onGo(n, this._currentIndex);

    const targetIndex = this.getTargetIndex(result, n);
    if (targetIndex === null) {
      window.history.go(-1);
      this.isNavigating = false;
      return true;
    }

    // Calculate browser delta
    const browserDelta = targetIndex - this._currentIndex;

    if (browserDelta !== 0) {
      // Store result for handlePopState to use
      this.pendingGoResult = result;
      window.history.go(browserDelta);
    } else {
      // Stay at the same index but cursor/location changed
      this.updateStateWithoutNavigation(result);
      this.isNavigating = false;
    }

    return true;
  };

  private updateStateWithoutNavigation = (result: TNavigationStoreGoResult<S>): void => {
    // Update location and state without changing browser index
    this._location = result.targetLocation;
    this._action = Action.Pop;

    // Save navigation store state to browser history
    const trikeState = createTrikeState(this._currentIndex, result.navigationState);
    window.history.replaceState(trikeState, '', createPath(this._location));

    this.notifyListeners('back', 'programmatic');
  };

  goBack = (): TNavigationResult => {
    return this.go(-1);
  };

  back = (): TNavigationResult => {
    return this.goBack();
  };

  goForward = (): TNavigationResult => {
    return this.go(1);
  };

  forward = (): TNavigationResult => {
    return this.goForward();
  };

  // Listener methods

  /**
   * V5 listener: ({ location, action }) => void
   */
  private listenV5 = (listener: TListenerV5): (() => void) => {
    this.listenersV5.add(listener);
    return () => {
      this.listenersV5.delete(listener);
    };
  };

  /**
   * V4 listener: (location, action) => void
   */
  private listenV4 = (listener: TListenerV4): (() => void) => {
    this.listenersV4.add(listener);
    return () => {
      this.listenersV4.delete(listener);
    };
  };

  listenNavigation = (listener: TNavigationListener): (() => void) => {
    this.navigationListeners.add(listener);
    return () => {
      this.navigationListeners.delete(listener);
    };
  };

  /**
   * V4 block: accepts prompt string/boolean or function returning string/boolean
   * block(prompt?: string | boolean | ((location, action) => string | boolean | null))
   */
  private blockV4 = (prompt?: TBlockPromptV4): (() => void) => {
    this.blockPromptV4 = prompt ?? true;

    const handleBeforeUnload = (e: BeforeUnloadEvent): unknown => {
      if (this.blockPromptV4) {
        e.preventDefault();
        const message = typeof this.blockPromptV4 === 'string' ? this.blockPromptV4 : '';
        e.returnValue = message;
        return e.returnValue;
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      this.blockPromptV4 = null;
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  };

  /**
   * V5 block: accepts blocker function with retry() capability
   * block(blocker: (tx: { action, location, retry() }) => void)
   */
  private blockV5 = (blocker: TBlockerV5): (() => void) => {
    this.blockerV5 = blocker;

    const handleBeforeUnload = (e: BeforeUnloadEvent): unknown => {
      if (this.blockerV5) {
        e.preventDefault();
        e.returnValue = '';
        return e.returnValue;
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);

    this.unblockV5 = (): void => {
      this.blockerV5 = null;
      this.unblockV5 = null;
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };

    return this.unblockV5;
  };

  // Create href from location
  createHref(location: Partial<Location>): string {
    return createPath(location);
  }

  // Cleanup
  destroy = (): void => {
    window.removeEventListener('popstate', this.handlePopState);
    this.listenersV4.clear();
    this.listenersV5.clear();
    this.navigationListeners.clear();

    // Clean up blockers
    if (this.unblockV5) {
      this.unblockV5();
    }
  };

  // Private methods
  private ensureBlockingEntry = (): void => {
    if (!this.navigationStore.shouldCreateBlockingEntry() || this.hasBlockingEntry) {
      return;
    }

    // Get current navigation store state for the blocking entry
    const currentNavigationState = this.navigationStore.onReplace(this._location).navigationState;

    this._currentIndex = 2;
    const blockingState = createTrikeState(2, currentNavigationState);
    window.history.pushState(blockingState, '', window.location.href);
    this.hasBlockingEntry = true;
  };

  private handlePopState = (event: PopStateEvent): void => {
    // Handle bounce-back completion
    if (this.isBouncingBack) {
      const trikeState = createTrikeState(this._currentIndex, this.bouncingBackData!.navigationState);
      window.history.replaceState(trikeState, '', window.location.href);
      this._location = this.bouncingBackData!.targetLocation;
      this._action = Action.Pop;
      this.isBouncingBack = false;
      this.bouncingBackData = null;
      this.notifyListeners('back', 'programmatic');
      return;
    }

    const state: unknown = event.state;

    if (!isTrikeState(state)) {
      // Invalid state - shouldn't happen normally
      return;
    }

    const newIndex = state.index;
    const direction: TNavigationDirection = newIndex < this._currentIndex ? 'back' : 'forward';
    const source: TNavigationSource = this.isNavigating ? 'programmatic' : 'browser';

    // Handle programmatic navigation (result already computed in go())
    if (this.isNavigating && this.pendingGoResult) {
      const result = this.pendingGoResult;
      this.pendingGoResult = null;

      // Normal programmatic navigation
      this._currentIndex = newIndex;
      this._location = result.targetLocation;
      this._action = Action.Pop;

      const trikeState = createTrikeState(newIndex, result.navigationState);
      window.history.replaceState(trikeState, '', createPath(this._location));

      this.notifyListeners(direction, source);
      this.isNavigating = false;
      return;
    }

    // Browser navigation - ask navigation store
    if (!this.isNavigating) {
      this.savePreviousState();
    }

    const navigationResult = this.navigationStore.onBrowserNavigation(this._currentIndex, newIndex);
    const requestedDelta = newIndex - this._currentIndex;
    const targetIndex = this.getTargetIndex(navigationResult, requestedDelta);

    if (targetIndex === null) {
      window.history.go(-1);
      this.isNavigating = false;
      return;
    }

    // Check if we need to bounce back
    if (targetIndex !== newIndex) {
      this.isBouncingBack = true;
      this.bouncingBackData = navigationResult;
      const delta = targetIndex - newIndex;
      window.history.go(delta);
      this.isNavigating = false;
      return;
    }

    // Check if navigation should be blocked
    if (this.hasActiveBlocker() && direction === 'back' && !this.isNavigating) {
      if (!this.confirmNavigation()) {
        // Restore previous position
        const delta = this._currentIndex - newIndex;
        window.history.go(delta);
        return;
      }
    }

    // Update state
    this._currentIndex = newIndex;
    this._location = navigationResult.targetLocation;
    this._action = Action.Pop;

    // Save navigation store state to browser history
    const trikeState = createTrikeState(newIndex, navigationResult.navigationState);
    window.history.replaceState(trikeState, '', createPath(this._location));

    this.notifyListeners(direction, source);
    this.isNavigating = false;
  };

  private getTargetIndex = (result: TNavigationStoreGoResult<S>, requestedDelta: number): TTrikeIndex | null => {
    if (result.actualDelta === 0) {
      if (requestedDelta < 0 && !this.navigationStore.shouldCreateBlockingEntry() && this._currentIndex === 1) {
        return null;
      }
      return this._currentIndex;
    }

    if (result.actualDelta > 0) {
      return this.navigationStore.canGoForward ? 2 : 3;
    }

    if (this.navigationStore.canGoBack) {
      return 2;
    }

    return this.navigationStore.shouldCreateBlockingEntry() ? 2 : 1;
  };

  private savePreviousState = (): void => {
    this.previousIndex = this._currentIndex;
    this.previousLocation = { ...this._location };
  };

  private notifyListeners = (direction: TNavigationDirection, source: TNavigationSource): void => {
    // Notify standard location listeners based on version
    if (this.version === 4) {
      // V4: (location, action) => void
      this.listenersV4.forEach((listener) => {
        listener(this._location, this._action);
      });
    } else {
      // V5: ({ location, action }) => void
      this.listenersV5.forEach((listener) => {
        listener({ location: this._location, action: this._action });
      });
    }

    // Notify navigation listeners with rich event
    if (this.previousIndex !== null && this.previousLocation !== null) {
      const event: TNavigationEvent = {
        from: {
          index: this.previousIndex,
          location: this.previousLocation,
        },
        to: {
          index: this._currentIndex,
          location: this._location,
        },
        direction,
        source,
        action: this._action,
      };

      this.navigationListeners.forEach((listener) => {
        listener(event);
      });
    }
  };

  private hasActiveBlocker = (): boolean => {
    if (this.version === 4) {
      return this.blockPromptV4 !== null;
    } else {
      return this.blockerV5 !== null;
    }
  };

  private confirmNavigation = (): boolean => {
    if (this.version === 4) {
      // V4: prompt-based blocking
      if (!this.blockPromptV4) {
        return true;
      }

      let message: string | boolean | null;

      if (typeof this.blockPromptV4 === 'function') {
        // Call the prompt function with current location and action
        message = this.blockPromptV4(this._location, this._action);
      } else {
        message = this.blockPromptV4;
      }

      // null or false means don't block
      if (message === null || message === false) {
        return true;
      }

      const confirmMessage = typeof message === 'string' ? message : 'Are you sure you want to leave this page?';
      return window.confirm(confirmMessage);
    } else {
      // V5: blocker function with retry()
      if (!this.blockerV5) {
        return true;
      }

      // In V5, we call the blocker and let it handle the UI
      // The blocker must call retry() to proceed
      // For simplicity, we return false and let blocker handle it
      let shouldProceed = false;

      const transition = {
        action: this._action,
        location: this._location,
        retry: (): void => {
          shouldProceed = true;
        },
      };

      this.blockerV5(transition);

      return shouldProceed;
    }
  };
}

// Factory function with version support
export function createTrikeHistory<
  S extends TNavigationStoreState = TNavigationStoreState,
  V extends THistoryVersion = 5,
>(
  navigationStore: ITrikeNavigationStore<S>,
  version?: V
): TTrikeHistoryByVersion<V> {
  return new TrikeHistory(navigationStore, version ?? (5 as V)) as TTrikeHistoryByVersion<V>;
}

import { Action, type Blocker, type Listener, type Location } from 'history';
import type {
  ITrikeHistory,
  ITrikeLocationController,
  TControllerNavigateResult,
  TNavigationDirection,
  TNavigationEvent,
  TNavigationListener,
  TNavigationResult,
  TNavigationSource,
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

export class TrikeHistory implements ITrikeHistory {
  // Public readonly properties from History interface (getters is below)
  private _action: Action = Action.Pop;
  private _location: Location;

  // Internal state
  private _currentIndex: TTrikeIndex;
  private readonly controller: ITrikeLocationController;

  // Original listeners - compatible with history
  private readonly listeners = new Set<Listener>();
  // Custom listeners for rich event
  private readonly navigationListeners = new Set<TNavigationListener>();

  // Navigation tracking
  private isNavigating = false;
  private previousIndex: TTrikeIndex | null = null;
  private previousLocation: Location | null = null;

  // Flag to ignore popstate during bounce-back from index 1
  private isBouncingBack = false;
  private bouncingBackData: TControllerNavigateResult | null = null;

  // Flag for lazy initialization of blocking entry
  private hasBlockingEntry = false;

  // Block handling
  private blockPrompt: string | boolean | null = null;

  constructor(controller: ITrikeLocationController) {
    this.controller = controller;

    // Check if we're restoring from a previous session
    const currentState: unknown = window.history.state;

    if (isTrikeState(currentState) && currentState.extra?.controller) {
      // Restore from existing state
      this._currentIndex = currentState.index;

      // Restore controller state
      this.controller.resumeSession(currentState.extra.controller);

      // Get location from controller
      this._location = this.controller.currentLocation;

      // Mark blocking entry as already present if index >= 2
      this.hasBlockingEntry = currentState.index >= 2;
    } else {
      // Fresh start - initialize with index 1
      this._currentIndex = 1;

      // Create initial location from URL
      const initialLocation = createLocationFromWindowUrl(window.location);

      // Initialize controller
      const result = this.controller.initialize(initialLocation);

      this._location = initialLocation;

      const initialState = createTrikeState(1, result.controllerState);
      window.history.replaceState(initialState, '', window.location.href);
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

    if (this.blockPrompt) {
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

    // Notify controller about push
    const controllerResult = this.controller.onPush(newLocation);

    if (shouldReplace(this._currentIndex)) {
      // At max index, use replace instead of push
      const trikeState = createTrikeState(3, controllerResult.controllerState);
      window.history.replaceState(trikeState, '', path);
      this._action = Action.Replace;
    } else {
      // Normal push
      const newIndex = getNextIndex(this._currentIndex);
      const trikeState = createTrikeState(newIndex, controllerResult.controllerState);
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

    // Notify controller about replace
    const controllerResult = this.controller.onReplace(newLocation);

    const trikeState = createTrikeState(this._currentIndex, controllerResult.controllerState);
    window.history.replaceState(trikeState, '', path);

    this._location = newLocation;
    this._action = Action.Replace;

    this.notifyListeners('replace', 'programmatic');
    this.isNavigating = false;
  };

  go = (n: number): TNavigationResult => {
    if (n === 0) {
      return false;
    }
    this.ensureBlockingEntry();

    const targetIndex = this._currentIndex + n;

    // Can't go forward beyond index 3
    if (n > 0 && targetIndex > 3) {
      return false;
    }

    // Can't go backward below index 1
    if (n < 0 && targetIndex < 1) {
      return false;
    }

    if (this.blockPrompt && n < 0) {
      if (!this.confirmNavigation()) {
        return false;
      }
    }

    this.savePreviousState();
    this.isNavigating = true;
    window.history.go(n);
    return true;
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
  listen = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  listenNavigation = (listener: TNavigationListener): (() => void) => {
    this.navigationListeners.add(listener);
    return () => {
      this.navigationListeners.delete(listener);
    };
  };

  // Block navigation
  blockV4 = (prompt?: string | boolean): (() => void) => {
    this.blockPrompt = prompt ?? true;

    const handleBeforeUnload = (e: BeforeUnloadEvent): unknown => {
      if (this.blockPrompt) {
        e.preventDefault();
        e.returnValue = typeof this.blockPrompt === 'string' ? this.blockPrompt : '';
        return e.returnValue;
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      this.blockPrompt = null;
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  };

  block = (_blocker: Blocker): (() => void) => {
    throw new Error('Not implemented');
  };

  // Create href from location
  createHref(location: Partial<Location>): string {
    return createPath(location);
  }

  // Cleanup
  destroy = (): void => {
    window.removeEventListener('popstate', this.handlePopState);
    this.listeners.clear();
    this.navigationListeners.clear();
  };

  // Private methods
  private ensureBlockingEntry = (): void => {
    if (!this.controller.shouldCreateBlockingEntry() || this.hasBlockingEntry) {
      return;
    }

    // Get current controller state for the blocking entry
    const currentControllerState = this.controller.onReplace(this._location).controllerState;

    this._currentIndex = 2;
    const blockingState = createTrikeState(2, currentControllerState);
    window.history.pushState(blockingState, '', window.location.href);
    this.hasBlockingEntry = true;
  };

  private handlePopState = (event: PopStateEvent): void => {
    // Ignore popstate during bounce-back
    if (this.isBouncingBack) {
      // Сохраненные данные в стейт, переменным - null, бабам - цветы, дитям - мороженое
      const trikeState = createTrikeState(this._currentIndex, this.bouncingBackData!.controllerState);
      window.history.replaceState(trikeState, '', window.location.href);
      this._location = this.bouncingBackData!.targetLocation!;
      this._action = Action.Pop;
      this.isBouncingBack = false;
      this.bouncingBackData = null;
      this.notifyListeners('replace', 'programmatic');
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

    // Save previous state if not already saved (browser navigation)
    if (!this.isNavigating) {
      this.savePreviousState();
    }

    // Ask controller about navigation
    let controllerResult;
    if (direction === 'back') {
      controllerResult = this.controller.onNavigateBack(this._currentIndex);
    } else {
      controllerResult = this.controller.onNavigateForward();
    }

    if (!controllerResult.allowToChangeIndex) {
      // Контроллер запретил менять индекс - откатываем
      // Для отката надо сохранить здесь в памяти состояние от контроллера и потом его засунуть в стейт браузера
      this.isBouncingBack = true;
      this.bouncingBackData = controllerResult;
      const delta = this._currentIndex - newIndex;
      window.history.go(delta);

      this.isNavigating = false;
      return;
    }

    // Check if navigation should be blocked by user prompt
    if (this.blockPrompt && direction === 'back' && !this.isNavigating) {
      if (!this.confirmNavigation()) {
        // Restore previous position
        const delta = this._currentIndex - newIndex;
        window.history.go(delta);
        return;
      }
    }

    // Update state
    this._currentIndex = newIndex;
    this._location = controllerResult.targetLocation!;
    this._action = Action.Pop;

    // Save controller state to browser history
    const trikeState = createTrikeState(newIndex, controllerResult.controllerState);
    window.history.replaceState(trikeState, '', createPath(this._location));

    this.notifyListeners(direction, source);
    this.isNavigating = false;
  };

  private savePreviousState = (): void => {
    this.previousIndex = this._currentIndex;
    this.previousLocation = { ...this._location };
  };

  private notifyListeners = (direction: TNavigationDirection, source: TNavigationSource): void => {
    // Notify standard location listeners
    this.listeners.forEach((listener) => {
      listener({ location: this._location, action: this._action });
    });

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

  private confirmNavigation = (): boolean => {
    if (!this.blockPrompt) {
      return true;
    }

    const message =
      typeof this.blockPrompt === 'string' ? this.blockPrompt : 'Are you sure you want to leave this page?';

    return window.confirm(message);
  };
}

// Factory function
export function createTrikeHistory(controller: ITrikeLocationController): ITrikeHistory {
  return new TrikeHistory(controller);
}

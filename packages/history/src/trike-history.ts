import { Action, type Location } from 'history';
import {
  type ITrikeHistoryV4,
  type ITrikeHistoryV5,
  type ITrikeNavigationStore,
  StaleNavigationTransitionError,
  type TBlockPromptV4,
  type TBlockerV5,
  type TCanLeaveGuard,
  type THistoryVersion,
  type TListenerV4,
  type TListenerV5,
  type TLocationDestinationV4,
  type TNavigationDirection,
  type TNavigationEvent,
  type TNavigationListener,
  type TNavigationResult,
  type TNavigationSource,
  type TNavigationStoreCommand,
  type TNavigationStoreGoResult,
  type TNavigationStoreState,
  type TPreparedNavigationTransition,
  type TTrikeHistoryByVersion,
  type TTrikeHistoryOptions,
  type TTrikeIndex,
  type TTrikeInternalState,
} from './types';
import {
  createLocationFromWindowUrl,
  createPath,
  createTrikeState,
  generateKey,
  isTrikeState,
  parsePath,
} from './utils';

type TLeaveAttempt = {
  generation: number;
  phase: 'returning' | 'checking' | 'preparing' | 'leaving';
};
type TPosition = TNavigationEvent['from'];

export class TrikeHistory<S extends TNavigationStoreState = TNavigationStoreState, V extends THistoryVersion = 5> {
  private _action: Action = Action.Pop;
  private _location: Location;
  private _currentIndex: TTrikeIndex;
  private maxIndex: TTrikeIndex;
  private readonly version: V;
  private readonly canLeaveGuard?: TCanLeaveGuard;
  public readonly navigationStore: ITrikeNavigationStore<S>;
  private readonly listenersV4 = new Set<TListenerV4>();
  private readonly listenersV5 = new Set<TListenerV5>();
  private readonly navigationListeners = new Set<TNavigationListener>();
  private traversal: { target: TTrikeIndex; done(): void } | null = null;
  private readonly operations: Array<() => void> = [];
  private attempt: TLeaveAttempt | null = null;
  private generation = 0;
  private rootSnapshotGeneration = -1;
  private destroyed = false;
  private leaving = false;
  private restoring = false;
  private blockingBrowserPop = false;
  private restoreTimer: number | null = null;
  private exitTimer: number | null = null;
  private blockPromptV4: TBlockPromptV4 = null;
  private unblockV4: (() => void) | null = null;
  private blockerV5: TBlockerV5 | null = null;
  private unblockV5: (() => void) | null = null;
  public listen: V extends 4 ? ITrikeHistoryV4['listen'] : ITrikeHistoryV5['listen'];
  public block: V extends 4 ? ITrikeHistoryV4['block'] : ITrikeHistoryV5['block'];

  constructor(navigationStore: ITrikeNavigationStore<S>, version?: undefined, options?: TTrikeHistoryOptions);
  constructor(navigationStore: ITrikeNavigationStore<S>, version: V, options?: TTrikeHistoryOptions);
  constructor(navigationStore: ITrikeNavigationStore<S>, version: V = 5 as V, options: TTrikeHistoryOptions = {}) {
    this.navigationStore = navigationStore;
    this.version = version;
    this.canLeaveGuard = options.canLeaveGuard;
    this.listen = (version === 4 ? this.listenV4 : this.listenV5) as typeof this.listen;
    this.block = (version === 4 ? this.blockV4 : this.blockV5) as typeof this.block;
    const state: unknown = window.history.state;
    if (isTrikeState(state) && state.navigationState) {
      this.navigationStore.resumeSession(state.navigationState as S);
      this._currentIndex = state.index;
      // У legacy-снимка известны только позиции до текущей. Новый push обрежет неизвестный хвост.
      const savedMax = state.driverState?.maxIndex;
      this.maxIndex =
        (savedMax === 1 || savedMax === 2 || savedMax === 3) && savedMax >= state.index ? savedMax : state.index;
    } else {
      this.navigationStore.initialize(createLocationFromWindowUrl(window.location));
      this._currentIndex = 1;
      this.maxIndex = 1;
    }
    this._location = this.navigationStore.currentLocation;
    this.writeCurrent();
    window.addEventListener('popstate', this.handlePopState);
    window.addEventListener('pageshow', this.handlePageShow);
    window.addEventListener('pagehide', this.handlePageHide);
    // Восстановление использует известную запись; новых записей до активации не создаёт.
    const restoredTarget = this.targetIndex();
    if (restoredTarget <= this.maxIndex && restoredTarget !== this._currentIndex) {
      this.scheduleRestore();
    }
  }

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

  push = (path: TLocationDestinationV4, state?: unknown): void => {
    if (this.destroyed) {
      return;
    }
    this.invalidateAttempt();
    this.runWhenReady(() => {
      const location = this.makeLocation(path, state);
      const plan = this.prepareAllowed({ type: 'push', location }, Action.Push, () => {
 this.push(path, state); 
});
      if (!plan) {
return;
}
      this.ensureBlockingEntry(() => {
        if (!this.commitPlan(plan)) {
return;
}
        this.invalidateAttempt();
        const from = this.position();
        this.rootSnapshotGeneration = -1;
        this._location = this.navigationStore.currentLocation;
        if (this._currentIndex < 3) {
          this._currentIndex = (this._currentIndex + 1) as TTrikeIndex;
          this.maxIndex = this._currentIndex;
          window.history.pushState(this.snapshot(), '', this.navigationPath(this._location));
        } else {
          this.writeCurrent();
        }
        this._action = Action.Push;
        this.notify(from, 'forward', 'programmatic', true);
      });
    });
  };

  replace = (path: TLocationDestinationV4, state?: unknown): void => {
    if (this.destroyed) {
      return;
    }
    this.invalidateAttempt();
    this.runWhenReady(() => {
      const location = this.makeLocation(path, state);
      const plan = this.prepareAllowed({ type: 'replace', location }, Action.Replace, () => {
 this.replace(path, state); 
});
      if (!plan) {
return;
}
      this.ensureBlockingEntry(() => {
        if (!this.commitPlan(plan)) {
return;
}
        this.invalidateAttempt();
        const from = this.position();
        this.rootSnapshotGeneration = -1;
        this._location = this.navigationStore.currentLocation;
        this._action = Action.Replace;
        this.writeCurrent();
        this.settleCursor(() => {
          this.notify(from, 'replace', 'programmatic', true);
        });
      });
    });
  };

  syncNavigationState = (): void => {
    if (this.destroyed) {
      return;
    }
    const deferredState = this.traversal || this.restoring ? this.navigationStore.navigationState : undefined;
    this.invalidateAttempt();
    this.runWhenReady(() => {
      this.invalidateAttempt();
      if (deferredState) {
        this.navigationStore.resumeSession(deferredState);
      }
      const from = this.position();
      this._location = this.navigationStore.currentLocation;
      this._action = Action.Replace;
      this.writeCurrent();
      this.ensureBlockingEntry(() => {
        this.settleCursor(() => {
          this.notify(from, 'replace', 'programmatic', true);
        });
      });
    });
  };

  go = (n: number): TNavigationResult => {
    if (this.destroyed || n === 0 || !Number.isFinite(n)) {
      return false;
    }
    if (n < 0 && this.attempt) {
      return this.requestLeave('programmatic');
    }
    // На подтверждённой логической границе событие не ждёт служебного возврата.
    const isBoundaryAttempt = n < 0 && !!this.canLeaveGuard && !this.canHandleBack;
    if ((this.traversal || this.restoring || this.blockingBrowserPop) && !isBoundaryAttempt) {
      this.operations.push(() => {
        this.go(n);
      });
      return false;
    }
    const plan = this.prepareAllowed({ type: 'go', n, fromIndex: this._currentIndex }, Action.Pop, () => {
return this.go(n)
});
    if (!plan) {
return false;
}
    if (plan.actualDelta === 0) {
      if (n >= 0 || this.canHandleBack) {
return false;
}
      if (this.traversal || this.restoring) {
return this.requestLeave('programmatic');
}
      let isAccepted = false;
      this.ensureBlockingEntry(() => {
        isAccepted = this.requestLeave('programmatic');
      });
      return isAccepted;
    }
    const from = this.position();
    let isAccepted = false;
    this.ensureBlockingEntry(() => {
 this.runWhenReady(() => {
        const result = this.commitPlan(plan) as TNavigationStoreGoResult<S> | null;
        if (!result) {
return;
}
        isAccepted = true;
        this.invalidateAttempt();
        this._location = result.targetLocation;
        this._action = Action.Pop;
        this.settleCursor(() => {
          this.notify(from, n < 0 ? 'back' : 'forward', 'programmatic', true);
        });
      }); 
}
    );
    return isAccepted;
  };

  back = (): boolean => {
    return this.go(-1);
  };
  goBack = (): boolean => {
    return this.go(-1);
  };
  forward = (): boolean => {
    return this.go(1);
  };
  goForward = (): boolean => {
    return this.go(1);
  };
  createHref(location: string | Partial<Location>): string {
    return typeof location === 'string' ? location : createPath(location);
  }

  private serviceComplete = (): void => {
    // Служебный переход завершён; публичное уведомление не требуется.
  };

  private makeLocation(path: TLocationDestinationV4, state: unknown): Location {
    const key = generateKey();
    if (typeof path === 'string') {
      const pathname = path === '' && this.version === 4 ? '/' : this._location.pathname;
      return { pathname, search: '', hash: '', ...parsePath(path), key, state: this.version === 5 ? state ?? null : state };
    }
    if (this.version === 4) {
      const normalize = (value: string | undefined, prefix: string): string => {
return value ? (value.startsWith(prefix) ? value : prefix + value) : ''
};
      return {
        pathname: path.pathname || this._location.pathname,
        search: normalize(path.search, '?'),
        hash: normalize(path.hash, '#'),
        key,
        state: path.state !== undefined ? path.state : state,
      };
    }
    return { pathname: this._location.pathname, search: '', hash: '', ...path, key, state: state === undefined ? null : state };
  }
  private navigationPath(location: Location): string {
    const { pathname = '/', search, hash } = location;
    return pathname + (search ? (search.startsWith('?') ? search : `?${  search}`) : '') +
      (hash ? (hash.startsWith('#') ? hash : `#${  hash}`) : '');
  }
  private position(): TPosition {
    return { index: this._currentIndex, location: this._location };
  }
  private snapshot(): TTrikeInternalState {
    return {
      ...createTrikeState(this._currentIndex, this.navigationStore.navigationState),
      driverState: { maxIndex: this.maxIndex },
    };
  }
  private writeCurrent(): void {
    window.history.replaceState(this.snapshot(), '', this.navigationPath(this._location));
    if (this._currentIndex === 1) {
      this.rootSnapshotGeneration = this.generation;
    }
  }

  private shouldCreateBlockingEntry(): boolean {
    return typeof this.canLeaveGuard === 'function' && this.maxIndex < 2;
  }
  private ensureBlockingEntry(done: () => void): void {
    if (this.shouldCreateBlockingEntry()) {
      this.maxIndex = 2;
      this.writeCurrent();
      this._currentIndex = 2;
      window.history.pushState(this.snapshot(), '', this.navigationPath(this._location));
    }
    if (this.canLeaveGuard && this._currentIndex === 1) {
      this.moveTo(2, done);
    } else {
      done();
    }
  }

  private get canHandleBack(): boolean {
    return this.navigationStore.canHandleBack ?? this.navigationStore.canGoBack;
  }

  private targetIndex(): TTrikeIndex {
    if (!this.canHandleBack) {
      return this.canLeaveGuard ? 2 : 1;
    }
    if (this.navigationStore.canGoForward) {
      return 2;
    }
    return this.maxIndex >= 3 ? 3 : 2;
  }

  private settleCursor(done: () => void): void {
    const target = this.targetIndex();
    if (target === 2 && this.navigationStore.canGoForward && this.maxIndex < 3) {
      // После legacy-восстановления середине истории нужна доступная стрелка вперёд.
      this.moveTo(3, () => {
        this.moveTo(2, done);
      });
    } else {
      this.moveTo(target, done);
    }
  }

  private runWhenReady(operation: () => void): void {
    if (this.traversal || this.restoring || this.blockingBrowserPop) {
      this.operations.push(operation);
    } else {
      operation();
    }
  }
  private drainOperations(): void {
    while (!this.traversal && !this.restoring && !this.destroyed && this.operations.length) {
      this.operations.shift()?.();
    }
  }
  private moveTo(target: TTrikeIndex, done: () => void): void {
    if (this.destroyed) {
      return;
    }
    if (target === this._currentIndex) {
      this.writeCurrent();
      done();
      return;
    }
    if (target > this.maxIndex) {
      // Неизвестный legacy-хвост заменяется только после реального логического перехода.
      if (this._currentIndex < this.maxIndex) {
        this.moveTo(this.maxIndex, () => {
          this.moveTo(target, done);
        });
        return;
      }
      this.maxIndex = target;
      this.writeCurrent();
      while (this._currentIndex < target) {
        this._currentIndex = (this._currentIndex + 1) as TTrikeIndex;
        window.history.pushState(this.snapshot(), '', this.navigationPath(this._location));
      }
      done();
      return;
    }
    this.traversal = { target, done };
    window.history.go(target - this._currentIndex);
  }

  private handlePopState = (event: PopStateEvent): void => {
    if (this.destroyed || !isTrikeState(event.state)) {
      return;
    }
    const arrived = event.state.index;
    if (arrived > this.maxIndex) {
      this.maxIndex = arrived;
    }
    if (this.leaving || this.restoring) {
      this.restorePage(event.state);
      return;
    }
    if (this.traversal && arrived === this.traversal.target) {
      const pending = this.traversal;
      this.traversal = null;
      this._currentIndex = arrived;
      this.writeCurrent();
      pending.done();
      this.drainOperations();
      return;
    }
    const from = this.position();
    this._currentIndex = arrived;
    const direction = arrived < from.index ? 'back' : 'forward';
    if (this.attempt && direction === 'back') {
      this.writeCurrent();
      this.requestLeave('browser', from);
      return;
    }
    this.blockingBrowserPop = true;
    let plan: TPreparedNavigationTransition<S> | null;
    try {
      plan = this.prepareAllowed(
        { type: 'browser', fromIndex: from.index, toIndex: arrived },
        Action.Pop,
        (delta) => {
return this.go(delta)
}
      );
    } catch (error) {
      this.moveTo(from.index, () => {
 this.drainOperations(); 
});
      throw error;
    } finally {
      this.blockingBrowserPop = false;
    }
    if (!plan) {
      this.moveTo(from.index, () => {
 this.drainOperations(); 
});
      return;
    }
    if (plan.actualDelta === 0) {
      this.writeCurrent();
      if (direction === 'back' && !this.canHandleBack) {
        this.requestLeave('browser', from);
      } else {
        this.settleCursor(this.serviceComplete);
      }
      return;
    }
    const result = this.commitPlan(plan) as TNavigationStoreGoResult<S> | null;
    if (!result) {
      this.moveTo(from.index, this.serviceComplete);
      return;
    }
    this.invalidateAttempt();
    this._location = result.targetLocation;
    this._action = Action.Pop;
    this.writeCurrent();
    this.settleCursor(() => {
      this.notify(from, direction, 'browser', true);
    });
  };

  private requestLeave(source: TNavigationSource, from = this.position()): boolean {
    if (!this.canLeaveGuard) {
      this.writeCurrent();
      this.leaving = true;
      window.history.go(-this._currentIndex);
      return true;
    }
    const attempt = this.attempt ?? { generation: this.generation, phase: 'returning' as const };
    this.attempt = attempt;
    this.notify(from, 'back', source, false);
    return this.resumeAttempt(attempt);
  }

  private resumeAttempt(attempt: TLeaveAttempt): boolean {
    if (!this.isCurrent(attempt) || attempt.phase === 'leaving') {
      return false;
    }
    if (this.traversal || this.restoring) {
      this.operations.push(() => {
        this.resumeAttempt(attempt);
      });
      return false;
    }
    if (this._currentIndex !== 2) {
      this.moveTo(2, () => {
        this.resumeAttempt(attempt);
      });
      return false;
    }
    if (attempt.phase === 'returning') {
      return this.checkGuard(attempt);
    }
    return attempt.phase === 'preparing' ? this.prepareExit(attempt) : false;
  }

  private isCurrent(attempt: TLeaveAttempt): boolean {
    return !this.destroyed && this.attempt === attempt && attempt.generation === this.generation;
  }
  private checkGuard(attempt: TLeaveAttempt): boolean {
    if (!this.isCurrent(attempt)) {
      return false;
    }
    attempt.phase = 'checking';
    try {
      const answer = this.canLeaveGuard!();
      if (typeof answer === 'boolean') {
        return this.finishGuard(attempt, answer);
      }
      Promise.resolve(answer).then(
        (allowed) => {
          this.finishGuard(attempt, allowed);
        },
        (error: unknown) => {
          this.failGuard(attempt, error);
        }
      );
    } catch (error) {
      this.failGuard(attempt, error);
    }
    return false;
  }
  private failGuard(attempt: TLeaveAttempt, error: unknown): void {
    console.error('TrikeHistory: canLeaveGuard failed', error);
    if (this.isCurrent(attempt)) {
      this.attempt = null;
    }
  }
  private finishGuard(attempt: TLeaveAttempt, allowed: boolean): boolean {
    if (!this.isCurrent(attempt)) {
      return false;
    }
    if (!allowed) {
      this.attempt = null;
      return false;
    }
    attempt.phase = 'preparing';
    return this.resumeAttempt(attempt);
  }

  private prepareExit(attempt: TLeaveAttempt): boolean {
    if (this.rootSnapshotGeneration !== this.generation) {
      this.moveTo(1, () => {
        if (this.isCurrent(attempt)) {
          this.moveTo(2, () => {
            this.resumeAttempt(attempt);
          });
        } else {
          this.settleCursor(this.serviceComplete);
        }
      });
      return false;
    }
    attempt.phase = 'leaving';
    this.leaving = true;
    window.history.go(-2);
    this.exitTimer = window.setTimeout(() => {
      this.exitTimer = null;
      const state: unknown = window.history.state;
      if (this.isCurrent(attempt) && isTrikeState(state) && state.index === 2) {
        this.attempt = null;
        this.leaving = false;
      }
    }, 0);
    return true;
  }
  private invalidateAttempt(): void {
    if (this.exitTimer !== null) {
      window.clearTimeout(this.exitTimer);
      this.exitTimer = null;
    }
    this.generation++;
    this.attempt = null;
    this.leaving = false;
  }

  private scheduleRestore(): void {
    if (this.restoreTimer !== null) {
      return;
    }
    this.restoring = true;
    this.restoreTimer = window.setTimeout(() => {
      this.restoreTimer = null;
      const state: unknown = window.history.state;
      if (isTrikeState(state)) {
        this.restorePage(state);
      }
    }, 0);
  }

  private restorePage(state: TTrikeInternalState): void {
    if (this.restoreTimer !== null) {
      window.clearTimeout(this.restoreTimer);
      this.restoreTimer = null;
    }
    this.restoring = false;
    if (this.attempt?.phase === 'leaving') {
      this.invalidateAttempt();
    }
    this.leaving = false;
    this._currentIndex = state.index;
    if (state.navigationState) {
      this.navigationStore.resumeSession(state.navigationState as S);
      this._location = this.navigationStore.currentLocation;
    }
    this.writeCurrent();
    this.settleCursor(() => {
      this.drainOperations();
    });
  }

  private handlePageHide = (): void => {
    this.invalidateAttempt();
    if (this.restoreTimer !== null) {
      window.clearTimeout(this.restoreTimer);
      this.restoreTimer = null;
    }
    this.restoring = false;
    this.leaving = true;
    this.traversal = null;
    this.operations.length = 0;
  };

  private handlePageShow = (event: PageTransitionEvent): void => {
    if (this.leaving || event.persisted) {
      this.scheduleRestore();
    }
  };

  private notify(from: TPosition, direction: TNavigationDirection, source: TNavigationSource, logical: boolean): void {
    const event: TNavigationEvent = {
      from,
      to: this.position(),
      direction,
      source,
      action: logical ? this._action : Action.Pop,
    };
    if (logical) {
      if (this.version === 4) {
        this.listenersV4.forEach((listener) => {
          listener(event.to.location, event.action);
        });
      } else {
        this.listenersV5.forEach((listener) => {
          listener({ location: event.to.location, action: event.action });
        });
      }
    }
    this.navigationListeners.forEach((listener) => {
      listener(event);
    });
  }
  private listenV4 = (listener: TListenerV4): (() => void) => {
    this.listenersV4.add(listener);
    return () => {
      this.listenersV4.delete(listener);
    };
  };
  private listenV5 = (listener: TListenerV5): (() => void) => {
    this.listenersV5.add(listener);
    return () => {
      this.listenersV5.delete(listener);
    };
  };
  listenNavigation = (listener: TNavigationListener): (() => void) => {
    this.navigationListeners.add(listener);
    return () => {
      this.navigationListeners.delete(listener);
    };
  };
  destroy = (): void => {
    this.invalidateAttempt();
    this.destroyed = true;
    this.operations.length = 0;
    this.traversal = null;
    window.removeEventListener('popstate', this.handlePopState);
    window.removeEventListener('pageshow', this.handlePageShow);
    window.removeEventListener('pagehide', this.handlePageHide);
    if (this.restoreTimer !== null) {
      window.clearTimeout(this.restoreTimer);
      this.restoreTimer = null;
    }
    this.listenersV4.clear();
    this.listenersV5.clear();
    this.navigationListeners.clear();
    this.unblockV4?.();
    this.unblockV5?.();
  };
  /**
   * Блокировка V4 принимает строку, логическое значение, null или функцию с результатом string, boolean, null или void.
   */
  private blockV4 = (prompt?: TBlockPromptV4): (() => void) => {
    this.unblockV4?.();
    this.blockPromptV4 = prompt === undefined ? false : prompt;

    const handleBeforeUnload = (e: BeforeUnloadEvent): unknown => {
      if (this.blockPromptV4 !== null) {
        e.preventDefault();
        const message = typeof this.blockPromptV4 === 'string' ? this.blockPromptV4 : '';
        e.returnValue = message;
        return e.returnValue;
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);

    const unblock = (): void => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      if (this.unblockV4 === unblock) {
        this.blockPromptV4 = null;
        this.unblockV4 = null;
      }
    };
    this.unblockV4 = unblock;
    return unblock;
  };

  /**
   * Блокировка V5: принимает функцию-обработчик с возможностью вызвать retry().
   * Сигнатура: block(blocker: (tx: { action, location, retry() }) => void)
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

  private hasActiveBlocker = (): boolean => {
    if (this.version === 4) {
      return this.blockPromptV4 !== null;
    } else {
      return this.blockerV5 !== null;
    }
  };

  private prepareAllowed(
    command: TNavigationStoreCommand,
    action: Action,
    retry: (delta: number) => void
  ): TPreparedNavigationTransition<S> | null {
    const plan = this.navigationStore.prepareTransition(command);
    if ((command.type === 'go' || command.type === 'browser') && plan.actualDelta === 0) {
return plan;
}
    if (this.hasActiveBlocker() && !this.confirmNavigation(plan.targetLocation, action, () => {
 retry(plan.actualDelta); 
})) {
return null;
}
    return plan;
  }

  private commitPlan(
    plan: TPreparedNavigationTransition<S>
  ): ReturnType<TPreparedNavigationTransition<S>['commit']> | null {
    try {
      return plan.commit();
    } catch (error) {
      if (error instanceof StaleNavigationTransitionError) {
return null;
}
      throw error;
    }
  }

  private confirmNavigation = (location: Location, action: Action, retry: () => void): boolean => {
    if (this.version === 4) {
      let message: string | boolean | null | void;

      if (typeof this.blockPromptV4 === 'function') {
        // Вызывает функцию подтверждения с целевой локацией и действием
        message = this.blockPromptV4(location, action);
      } else {
        message = this.blockPromptV4;
      }

      return typeof message === 'string' ? window.confirm(message) : message !== false;
    } else {
      if (!this.blockerV5) {
return true;
}
      this.blockerV5({ action, location, retry });
      return false;
    }
  };
}

export function createTrikeHistory<S extends TNavigationStoreState = TNavigationStoreState>(
  navigationStore: ITrikeNavigationStore<S>,
  version?: undefined,
  options?: TTrikeHistoryOptions
): ITrikeHistoryV5;
export function createTrikeHistory<
  S extends TNavigationStoreState = TNavigationStoreState,
  V extends THistoryVersion = 5,
>(navigationStore: ITrikeNavigationStore<S>, version?: V, options?: TTrikeHistoryOptions): TTrikeHistoryByVersion<V>;
export function createTrikeHistory<
  S extends TNavigationStoreState = TNavigationStoreState,
  V extends THistoryVersion = 5,
>(navigationStore: ITrikeNavigationStore<S>, version?: V, options?: TTrikeHistoryOptions): TTrikeHistoryByVersion<V> {
  return new TrikeHistory(navigationStore, version ?? (5 as V), options) as TTrikeHistoryByVersion<V>;
}

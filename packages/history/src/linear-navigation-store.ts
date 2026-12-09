import type { Location } from 'history';
import type { ITrikeNavigationStore, TNavigationStoreGoResult, TNavigationStorePushResult, TTrikeIndex } from './types';

export type TLinearNavigationEntry = {
  location: Location;
};

export type TLinearNavigationState = {
  entries: Array<TLinearNavigationEntry>;
  cursor: number;
};

export class LinearNavigationStore implements ITrikeNavigationStore<TLinearNavigationState> {
  private entries: Array<TLinearNavigationEntry> = [];
  private cursor: number = -1;

  constructor(...legacyOptions: []) {
    rejectLegacyOptions((legacyOptions as Array<unknown>)[0]);
  }

  initialize(location: Location): TNavigationStorePushResult<TLinearNavigationState> {
    this.entries = [{ location }];
    this.cursor = 0;
    return { navigationState: this.navigationState };
  }

  onPush(location: Location): TNavigationStorePushResult<TLinearNavigationState> {
    this.entries = this.entries.slice(0, this.cursor + 1);
    this.entries.push({ location });
    this.cursor = this.entries.length - 1;
    return { navigationState: this.navigationState };
  }

  onReplace(location: Location): TNavigationStorePushResult<TLinearNavigationState> {
    if (this.cursor < 0 || this.cursor >= this.entries.length) {
      throw new Error('LinearNavigationStore: invalid cursor state on replace');
    }
    this.entries[this.cursor] = { location };
    return { navigationState: this.navigationState };
  }

  onGo(n: number, _fromIndex: TTrikeIndex): TNavigationStoreGoResult<TLinearNavigationState> {
    if (n === 0) {
      return {
        navigationState: this.navigationState,
        targetLocation: this.entries[this.cursor].location,
        actualDelta: 0,
      };
    }

    if (n > 0) {
      return this.handleGoForward(n);
    }

    return this.handleGoBack(-n);
  }

  onBrowserNavigation(fromIndex: TTrikeIndex, toIndex: TTrikeIndex): TNavigationStoreGoResult<TLinearNavigationState> {
    const n = toIndex > fromIndex ? 1 : -1;
    return this.onGo(n, fromIndex);
  }

  resumeSession(state: TLinearNavigationState): void {
    this.entries = state.entries;
    this.cursor = state.cursor;
  }

  get currentLocation(): Location {
    if (this.cursor < 0 || this.cursor >= this.entries.length) {
      throw new Error('LinearNavigationStore: invalid cursor state');
    }
    return this.entries[this.cursor].location;
  }

  get navigationState(): TLinearNavigationState {
    return {
      entries: [...this.entries],
      cursor: this.cursor,
    };
  }

  get canGoBack(): boolean {
    return this.cursor > 0;
  }

  get canHandleBack(): boolean {
    return this.canGoBack;
  }

  get canGoForward(): boolean {
    return this.cursor < this.entries.length - 1;
  }

  private handleGoForward(steps: number): TNavigationStoreGoResult<TLinearNavigationState> {
    const entriesAhead = this.entries.length - 1 - this.cursor;

    if (entriesAhead === 0) {
      return {
        navigationState: this.navigationState,
        targetLocation: this.entries[this.cursor].location,
        actualDelta: 0,
      };
    }

    const actualSteps = Math.min(steps, entriesAhead);
    this.cursor += actualSteps;

    return {
      navigationState: this.navigationState,
      targetLocation: this.entries[this.cursor].location,
      actualDelta: actualSteps,
    };
  }

  private handleGoBack(steps: number): TNavigationStoreGoResult<TLinearNavigationState> {
    const entriesBehind = this.cursor;

    if (entriesBehind === 0) {
      return {
        navigationState: this.navigationState,
        targetLocation: this.entries[this.cursor].location,
        actualDelta: 0,
      };
    }

    if (steps > entriesBehind) {
      this.cursor = 0;
      return {
        navigationState: this.navigationState,
        targetLocation: this.entries[this.cursor].location,
        actualDelta: -entriesBehind,
      };
    }

    if (steps === entriesBehind) {
      this.cursor = 0;
      return {
        navigationState: this.navigationState,
        targetLocation: this.entries[this.cursor].location,
        actualDelta: -steps,
      };
    }

    this.cursor -= steps;

    return {
      navigationState: this.navigationState,
      targetLocation: this.entries[this.cursor].location,
      actualDelta: -steps,
    };
  }
}

export function createLinearNavigationStore(...legacyOptions: []): LinearNavigationStore {
  rejectLegacyOptions((legacyOptions as Array<unknown>)[0]);
  return new LinearNavigationStore();
}

function rejectLegacyOptions(options: unknown): void {
  if (options && typeof options === 'object' && 'canLeaveBack' in options) {
    throw new TypeError(
      'canLeaveBack was removed from LinearNavigationStore. Use createTrikeHistory(store, version, { canLeaveGuard: () => false }) to prevent leaving the site.'
    );
  }
}

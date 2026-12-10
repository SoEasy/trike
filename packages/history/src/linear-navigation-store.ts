import type { Location } from 'history';
import {
  type ITrikeNavigationStore,
  StaleNavigationTransitionError,
  type TNavigationStoreCommand,
  type TNavigationStoreGoResult,
  type TNavigationStorePushResult,
  type TPreparedNavigationTransition,
  type TTrikeIndex,
} from './types';

export type TLinearNavigationEntry = {
  location: Location;
};

export type TLinearNavigationState = {
  entries: Array<TLinearNavigationEntry>;
  cursor: number;
};

export class LinearNavigationStore implements ITrikeNavigationStore<TLinearNavigationState> {
  private revision = 0;
  private entries: Array<TLinearNavigationEntry> = [];
  private cursor: number = -1;

  constructor(...legacyOptions: []) {
    rejectLegacyOptions((legacyOptions as Array<unknown>)[0]);
  }

  initialize(location: Location): TNavigationStorePushResult<TLinearNavigationState> {
    this.revision++;
    this.entries = [{ location }];
    this.cursor = 0;
    return { navigationState: this.navigationState };
  }

  prepareTransition(command: TNavigationStoreCommand): TPreparedNavigationTransition<TLinearNavigationState> {
    const revision = this.revision;
    const preview = new LinearNavigationStore();
    preview.resumeSession(this.navigationState);
    const result =
      command.type === 'push'
        ? preview.applyPush(command.location)
        : command.type === 'replace'
          ? preview.applyReplace(command.location)
          : command.type === 'go'
            ? preview.applyGo(command.n, command.fromIndex)
            : preview.applyBrowserNavigation(command.fromIndex, command.toIndex);
    const targetLocation = preview.currentLocation;
    const actualDelta =
      command.type === 'push'
        ? 1
        : command.type === 'replace'
          ? 0
          : (result as TNavigationStoreGoResult<TLinearNavigationState>).actualDelta;
    let isUsed = false;
    return {
      targetLocation,
      actualDelta,
      commit: (): ReturnType<TPreparedNavigationTransition<TLinearNavigationState>['commit']> => {
        if (isUsed || this.revision !== revision) {
throw new StaleNavigationTransitionError('LinearNavigationStore: stale or already committed transition');
}
        isUsed = true;
        this.resumeSession(result.navigationState);
        return result;
      },
    };
  }

  onPush(location: Location): TNavigationStorePushResult<TLinearNavigationState> {
    return this.prepareTransition({ type: 'push', location }).commit();
  }
  onReplace(location: Location): TNavigationStorePushResult<TLinearNavigationState> {
    return this.prepareTransition({ type: 'replace', location }).commit();
  }
  onGo(n: number, fromIndex: TTrikeIndex): TNavigationStoreGoResult<TLinearNavigationState> {
    return this.prepareTransition({
      type: 'go',
      n,
      fromIndex,
    }).commit() as TNavigationStoreGoResult<TLinearNavigationState>;
  }
  onBrowserNavigation(fromIndex: TTrikeIndex, toIndex: TTrikeIndex): TNavigationStoreGoResult<TLinearNavigationState> {
    return this.prepareTransition({
      type: 'browser',
      fromIndex,
      toIndex,
    }).commit() as TNavigationStoreGoResult<TLinearNavigationState>;
  }

  private applyPush(location: Location): TNavigationStorePushResult<TLinearNavigationState> {
    this.entries = this.entries.slice(0, this.cursor + 1);
    this.entries.push({ location });
    this.cursor = this.entries.length - 1;
    return { navigationState: this.navigationState };
  }

  private applyReplace(location: Location): TNavigationStorePushResult<TLinearNavigationState> {
    if (this.cursor < 0 || this.cursor >= this.entries.length) {
      throw new Error('LinearNavigationStore: invalid cursor state on replace');
    }
    this.entries[this.cursor] = { location };
    return { navigationState: this.navigationState };
  }

  private applyGo(n: number, _fromIndex: TTrikeIndex): TNavigationStoreGoResult<TLinearNavigationState> {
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

  private applyBrowserNavigation(
    fromIndex: TTrikeIndex,
    toIndex: TTrikeIndex
  ): TNavigationStoreGoResult<TLinearNavigationState> {
    const n = toIndex > fromIndex ? 1 : -1;
    return this.applyGo(n, fromIndex);
  }

  resumeSession(state: TLinearNavigationState): void {
    this.revision++;
    this.entries = [...state.entries];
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

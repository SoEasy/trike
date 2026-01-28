import type { Location } from 'history';
import type {
  TControllerEntry,
  TControllerState,
  TControllerPushResult,
  TControllerGoResult,
  TControllerOptions,
  ITrikeLocationController,
  TTrikeIndex,
} from './types';

export class TrikeLocationController implements ITrikeLocationController {
  private entries: Array<TControllerEntry> = [];
  private cursor: number = -1;
  private readonly canLeaveBack: boolean;

  constructor(options: TControllerOptions = {}) {
    this.canLeaveBack = options.canLeaveBack ?? false;
  }

  initialize(location: Location): TControllerPushResult {
    this.entries = [{ location }];
    this.cursor = 0;
    return { controllerState: this.getState() };
  }

  onPush(location: Location): TControllerPushResult {
    // Remove entries after cursor (browser behavior on push)
    this.entries = this.entries.slice(0, this.cursor + 1);
    // Add new entry
    this.entries.push({ location });
    this.cursor = this.entries.length - 1;
    return { controllerState: this.getState() };
  }

  onReplace(location: Location): TControllerPushResult {
    if (this.cursor < 0 || this.cursor >= this.entries.length) {
      throw new Error('TrikeLocationController: invalid cursor state on replace');
    }
    this.entries[this.cursor] = { location };
    return { controllerState: this.getState() };
  }

  onGo(n: number, fromIndex: TTrikeIndex): TControllerGoResult {
    if (n === 0) {
      return {
        controllerState: this.getState(),
        targetLocation: this.entries[this.cursor].location,
        actualDelta: 0,
        targetIndex: fromIndex,
        shouldLeaveSite: false,
      };
    }

    if (n > 0) {
      return this.handleGoForward(n, fromIndex);
    } else {
      return this.handleGoBack(-n, fromIndex);
    }
  }

  onBrowserNavigation(fromIndex: TTrikeIndex, toIndex: TTrikeIndex): TControllerGoResult {
    // Browser navigation is always ±1 step
    const n = toIndex > fromIndex ? 1 : -1;
    return this.onGo(n, fromIndex);
  }

  private handleGoForward(steps: number, fromIndex: TTrikeIndex): TControllerGoResult {
    const entriesAhead = this.entries.length - 1 - this.cursor;

    if (entriesAhead === 0) {
      // No entries ahead - stay in place
      return {
        controllerState: this.getState(),
        targetLocation: this.entries[this.cursor].location,
        actualDelta: 0,
        targetIndex: fromIndex,
        shouldLeaveSite: false,
      };
    }

    const actualSteps = Math.min(steps, entriesAhead);
    this.cursor += actualSteps;

    // Determine target index
    let targetIndex: TTrikeIndex;
    const isAtEnd = this.cursor >= this.entries.length - 1;

    if (isAtEnd) {
      // At the end of controller entries - index should be 3
      targetIndex = 3;
    } else {
      // Not at end - index should be 2 (middle position)
      targetIndex = 2;
    }

    return {
      controllerState: this.getState(),
      targetLocation: this.entries[this.cursor].location,
      actualDelta: actualSteps,
      targetIndex,
      shouldLeaveSite: false,
    };
  }

  private handleGoBack(steps: number, fromIndex: TTrikeIndex): TControllerGoResult {
    const entriesBehind = this.cursor;

    if (entriesBehind === 0) {
      // Already at the beginning
      if (this.canLeaveBack && steps > 0) {
        // Want to leave the site
        return {
          controllerState: this.getState(),
          targetLocation: this.entries[this.cursor].location,
          actualDelta: 0,
          targetIndex: 1,
          shouldLeaveSite: true,
        };
      }
      // Cannot go back, stay in place
      return {
        controllerState: this.getState(),
        targetLocation: this.entries[this.cursor].location,
        actualDelta: 0,
        targetIndex: fromIndex,
        shouldLeaveSite: false,
      };
    }

    if (steps > entriesBehind) {
      // Want to go further back than entries allow
      this.cursor = 0;

      if (this.canLeaveBack) {
        // Can leave the site
        return {
          controllerState: this.getState(),
          targetLocation: this.entries[this.cursor].location,
          actualDelta: -entriesBehind,
          targetIndex: 1,
          shouldLeaveSite: true,
        };
      } else {
        // Cannot leave - stay at cursor 0 with index 2
        return {
          controllerState: this.getState(),
          targetLocation: this.entries[this.cursor].location,
          actualDelta: -entriesBehind,
          targetIndex: 2,
          shouldLeaveSite: false,
        };
      }
    }

    if (steps === entriesBehind) {
      // Go exactly to the beginning
      this.cursor = 0;

      if (this.canLeaveBack) {
        // Allow index to change to 1 (ready to leave)
        return {
          controllerState: this.getState(),
          targetLocation: this.entries[this.cursor].location,
          actualDelta: -steps,
          targetIndex: 1,
          shouldLeaveSite: false,
        };
      } else {
        // Cannot leave - stay at index 2
        return {
          controllerState: this.getState(),
          targetLocation: this.entries[this.cursor].location,
          actualDelta: -steps,
          targetIndex: 2,
          shouldLeaveSite: false,
        };
      }
    }

    // Normal case: steps < entriesBehind
    this.cursor -= steps;

    // From index 3 we can go to index 2
    // From index 2 we stay at index 2 (unless going to beginning with canLeaveBack - processed above)
    return {
      controllerState: this.getState(),
      targetLocation: this.entries[this.cursor].location,
      actualDelta: -steps,
      targetIndex: 2,
      shouldLeaveSite: false,
    };
  }

  shouldCreateBlockingEntry(): boolean {
    return !this.canLeaveBack;
  }

  resumeSession(state: TControllerState): void {
    this.entries = state.entries;
    this.cursor = state.cursor;
  }

  private getState(): TControllerState {
    return {
      entries: [...this.entries],
      cursor: this.cursor,
    };
  }
  get currentLocation(): Location {
    if (this.cursor < 0 || this.cursor >= this.entries.length) {
      throw new Error('TrikeLocationController: invalid cursor state');
    }
    return this.entries[this.cursor].location;
  }

  get canGoBack(): boolean {
    return this.cursor > 0;
  }

  get canGoForward(): boolean {
    return this.cursor < this.entries.length - 1;
  }
}

export function createTrikeLocationController(options: TControllerOptions = {}): ITrikeLocationController {
  return new TrikeLocationController(options);
}

import type { Location } from 'history';
import type {
  TControllerEntry,
  TControllerState,
  TControllerPushResult,
  TControllerNavigateResult,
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

  onNavigateBack(from: TTrikeIndex): TControllerNavigateResult {
    if (this.cursor <= 0) {
      // Отступать некуда - позади null
      return {
        allowToChangeIndex: false,
        controllerState: this.getState(),
        // важно вернуть нулевой локейшн, чтоб пустоту не подсунуть слушателям
        targetLocation: this.entries[this.cursor].location,
      };
    }

    this.cursor--;
    let isIndexChangeAllowed = false;
    // с третьего уровня всегда можно поменять уровень на 2
    if (from === 3) {
      isIndexChangeAllowed = true;
    } else {
      // Если можно уйти с сайта - то
      if (this.canLeaveBack) {
        isIndexChangeAllowed = this.cursor === 0;
      } else {
        isIndexChangeAllowed = false;
      }
    }

    return {
      allowToChangeIndex: isIndexChangeAllowed,
      controllerState: this.getState(),
      targetLocation: this.entries[this.cursor].location,
    };
  }

  onNavigateForward(): TControllerNavigateResult {
    if (this.cursor >= this.entries.length - 1) {
      // Abnormal situation - no entries ahead
      throw new Error('TrikeLocationController: cannot go forward, no entries ahead');
    }

    this.cursor++;
    return {
      // Пока не дойдем до конца - с index: 2 нельзя уходить
      allowToChangeIndex: this.cursor >= this.entries.length - 1,
      controllerState: this.getState(),
      targetLocation: this.entries[this.cursor].location,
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

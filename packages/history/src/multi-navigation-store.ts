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

export type TMultiNavigationEntry = {
  location: Location;
};

export type TMultiNavigationWindowState = {
  prefix: string;
  canLeaveBack: boolean;
  entries: Array<TMultiNavigationEntry>;
  cursor: number;
};

export type TMultiNavigationState = {
  activeWindowId: string;
  order: Array<string>;
  windows: Record<string, TMultiNavigationWindowState>;
};

export type TMultiNavigationStoreOptions = {
  canLeaveBack?: boolean;
};

export type TCreateMultiNavigationWindowOptions = {
  canLeaveBack?: boolean;
};

export class MultiNavigationStore implements ITrikeNavigationStore<TMultiNavigationState> {
  private revision = 0;
  private activeWindowId = '';
  private order: Array<string> = [];
  private windows: Record<string, TMultiNavigationWindowState> = Object.create(null) as Record<string, TMultiNavigationWindowState>;
  private readonly canLeaveBack: boolean;

  constructor(options: TMultiNavigationStoreOptions = {}) {
    this.canLeaveBack = options.canLeaveBack ?? false;
  }

  createWindow(prefix: string, options: TCreateMultiNavigationWindowOptions = {}): string {
    const normalizedPrefix = normalizePrefix(prefix);
    if (!isValidPrefix(normalizedPrefix)) {
      throw new Error(`MultiNavigationStore: invalid window prefix ${JSON.stringify(normalizedPrefix)}`);
    }

    if (this.hasWindow(normalizedPrefix)) {
      return normalizedPrefix;
    }

    this.revision++;
    this.windows[normalizedPrefix] = {
      prefix: normalizedPrefix,
      canLeaveBack: options.canLeaveBack ?? this.canLeaveBack,
      entries: [{ location: createLocalLocation('/') }],
      cursor: 0,
    };
    this.order.push(normalizedPrefix);

    if (!this.activeWindowId) {
      this.activeWindowId = normalizedPrefix;
    }

    return normalizedPrefix;
  }

  activateWindow(windowId: string): boolean {
    if (!this.hasWindow(windowId)) {
      return false;
    }

    this.revision++;
    this.activeWindowId = windowId;
    return true;
  }

  closeWindow(windowId: string): boolean {
    if (!this.hasWindow(windowId) || this.order.length <= 1) {
      return false;
    }

    this.revision++;
    const closedIndex = this.order.indexOf(windowId);
    delete this.windows[windowId];
    this.order = this.order.filter((id) => {
      return id !== windowId;
    });

    if (this.activeWindowId === windowId) {
      const nextIndex = Math.min(closedIndex, this.order.length - 1);
      this.activeWindowId = this.order[nextIndex];
    }

    return true;
  }

  initialize(location: Location): TNavigationStorePushResult<TMultiNavigationState> {
    this.revision++;
    if (this.order.length === 0) {
      const decoded = this.decodeLocation(location);
      const windowId = this.createWindow(decoded.windowId);
      this.activeWindowId = windowId;
      this.replaceActiveLocation(decoded.localLocation);
      return { navigationState: this.navigationState };
    }

    const decoded = this.decodeLocation(location);
    if (this.hasWindow(decoded.windowId)) {
      this.activeWindowId = decoded.windowId;
      this.replaceActiveLocation(decoded.localLocation);
    }

    return { navigationState: this.navigationState };
  }

  prepareTransition(command: TNavigationStoreCommand): TPreparedNavigationTransition<TMultiNavigationState> {
    const revision = this.revision;
    const preview = new MultiNavigationStore();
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
          : (result as TNavigationStoreGoResult<TMultiNavigationState>).actualDelta;
    let isUsed = false;
    return {
      targetLocation,
      actualDelta,
      commit: (): ReturnType<TPreparedNavigationTransition<TMultiNavigationState>['commit']> => {
        if (isUsed || this.revision !== revision) {
throw new StaleNavigationTransitionError('MultiNavigationStore: stale or already committed transition');
}
        isUsed = true;
        this.resumeSession(result.navigationState);
        return result;
      },
    };
  }

  onPush(location: Location): TNavigationStorePushResult<TMultiNavigationState> {
    return this.prepareTransition({ type: 'push', location }).commit();
  }
  onReplace(location: Location): TNavigationStorePushResult<TMultiNavigationState> {
    return this.prepareTransition({ type: 'replace', location }).commit();
  }
  onGo(n: number, fromIndex: TTrikeIndex): TNavigationStoreGoResult<TMultiNavigationState> {
    return this.prepareTransition({
      type: 'go',
      n,
      fromIndex,
    }).commit() as TNavigationStoreGoResult<TMultiNavigationState>;
  }
  onBrowserNavigation(fromIndex: TTrikeIndex, toIndex: TTrikeIndex): TNavigationStoreGoResult<TMultiNavigationState> {
    return this.prepareTransition({
      type: 'browser',
      fromIndex,
      toIndex,
    }).commit() as TNavigationStoreGoResult<TMultiNavigationState>;
  }

  private applyPush(location: Location): TNavigationStorePushResult<TMultiNavigationState> {
    const decoded = this.decodeLocation(location);
    if (this.hasWindow(decoded.windowId)) {
      this.activeWindowId = decoded.windowId;
    }

    const activeWindow = this.getActiveWindow();
    const localLocation =
      decoded.windowId === this.activeWindowId
        ? decoded.localLocation
        : { ...location, pathname: location.pathname ?? '/' };

    activeWindow.entries = activeWindow.entries.slice(0, activeWindow.cursor + 1);
    activeWindow.entries.push({ location: localLocation });
    activeWindow.cursor = activeWindow.entries.length - 1;

    return { navigationState: this.navigationState };
  }

  private applyReplace(location: Location): TNavigationStorePushResult<TMultiNavigationState> {
    const decoded = this.decodeLocation(location);
    if (this.hasWindow(decoded.windowId)) {
      this.activeWindowId = decoded.windowId;
    }

    this.replaceActiveLocation(
      decoded.windowId === this.activeWindowId
        ? decoded.localLocation
        : { ...location, pathname: location.pathname ?? '/' }
    );

    return { navigationState: this.navigationState };
  }

  private applyGo(n: number, _fromIndex: TTrikeIndex): TNavigationStoreGoResult<TMultiNavigationState> {
    if (n === 0) {
      return this.createGoResult(0);
    }

    if (n > 0) {
      return this.handleGoForward(n);
    }

    return this.handleGoBack(-n);
  }

  private applyBrowserNavigation(
    fromIndex: TTrikeIndex,
    toIndex: TTrikeIndex
  ): TNavigationStoreGoResult<TMultiNavigationState> {
    const n = toIndex > fromIndex ? 1 : -1;
    return this.applyGo(n, fromIndex);
  }

  resumeSession(state: TMultiNavigationState): void {
    for (const id of Object.keys(state.windows)) {
      const prefix = state.windows[id].prefix;
      if (typeof prefix !== 'string' || !isValidPrefix(prefix) || id !== prefix) {
        throw new Error(`MultiNavigationStore: invalid window prefix for key ${JSON.stringify(id)}`);
      }
    }
    this.revision++;
    this.activeWindowId = state.activeWindowId;
    this.order = [...state.order];
    this.windows = copyWindows(state.windows);
  }

  get currentLocation(): Location {
    const activeWindow = this.getActiveWindow();
    return encodeWindowLocation(activeWindow.prefix, activeWindow.entries[activeWindow.cursor].location);
  }

  get navigationState(): TMultiNavigationState {
    return {
      activeWindowId: this.activeWindowId,
      order: [...this.order],
      windows: copyWindows(this.windows),
    };
  }

  get canGoBack(): boolean {
    return this.getActiveWindow().cursor > 0;
  }

  get canHandleBack(): boolean {
    const activeWindow = this.getActiveWindow();
    return this.canGoBack || (activeWindow.canLeaveBack && this.order.length > 1);
  }

  get canGoForward(): boolean {
    const activeWindow = this.getActiveWindow();
    return activeWindow.cursor < activeWindow.entries.length - 1;
  }

  private handleGoForward(steps: number): TNavigationStoreGoResult<TMultiNavigationState> {
    const activeWindow = this.getActiveWindow();
    const entriesAhead = activeWindow.entries.length - 1 - activeWindow.cursor;

    if (entriesAhead === 0) {
      return this.createGoResult(0);
    }

    const actualSteps = Math.min(steps, entriesAhead);
    activeWindow.cursor += actualSteps;
    return this.createGoResult(actualSteps);
  }

  private handleGoBack(steps: number): TNavigationStoreGoResult<TMultiNavigationState> {
    const activeWindow = this.getActiveWindow();
    const entriesBehind = activeWindow.cursor;

    if (entriesBehind === 0) {
      if (activeWindow.canLeaveBack && this.closeWindow(this.activeWindowId)) {
        return this.createGoResult(-1);
      }

      return this.createGoResult(0);
    }

    const actualSteps = Math.min(steps, entriesBehind);
    activeWindow.cursor -= actualSteps;
    return this.createGoResult(-actualSteps);
  }

  private createGoResult(actualDelta: number): TNavigationStoreGoResult<TMultiNavigationState> {
    return {
      navigationState: this.navigationState,
      targetLocation: this.currentLocation,
      actualDelta,
    };
  }

  private replaceActiveLocation(location: Location): void {
    const activeWindow = this.getActiveWindow();
    activeWindow.entries[activeWindow.cursor] = { location };
  }

  private decodeLocation(
    location: Location,
    fallbackWindowId = this.activeWindowId
  ): { windowId: string; localLocation: Location } {
    const [rawPrefix = fallbackWindowId || 'window1', ...rest] = (location.pathname ?? '').split('/').filter(Boolean);
    const windowId = normalizePrefix(rawPrefix);
    const localPathname = rest.length > 0 ? `/${rest.join('/')}` : '/';

    return {
      windowId,
      localLocation: {
        ...location,
        pathname: localPathname,
      },
    };
  }

  private getActiveWindow(): TMultiNavigationWindowState {
    if (!this.hasWindow(this.activeWindowId)) {
      throw new Error('MultiNavigationStore: active window not found');
    }

    return this.windows[this.activeWindowId];
  }

  private hasWindow(id: string): boolean {
    return Object.prototype.hasOwnProperty.call(this.windows, id);
  }
}

function copyWindows(windows: Record<string, TMultiNavigationWindowState>): Record<string, TMultiNavigationWindowState> {
  const copy: Record<string, TMultiNavigationWindowState> = Object.create(null) as Record<string, TMultiNavigationWindowState>;
  for (const id of Object.keys(windows)) {
    const window = windows[id];
    copy[id] = { ...window, entries: [...window.entries] };
  }
  return copy;
}

export function createMultiNavigationStore(options: TMultiNavigationStoreOptions = {}): MultiNavigationStore {
  return new MultiNavigationStore(options);
}

function normalizePrefix(prefix: string): string {
  return prefix.replace(/^\/+|\/+$/g, '') || 'window1';
}

function isValidPrefix(prefix: string): boolean {
  return prefix.length > 0 && !/[/?#]/.test(prefix);
}

function createLocalLocation(pathname: string): Location {
  return {
    pathname,
    search: '',
    hash: '',
    state: null,
    key: generateKey(),
  };
}

function encodeWindowLocation(prefix: string, location: Location): Location {
  const localPathname = !location.pathname || location.pathname === '/' ? '' : `/${location.pathname.replace(/^\/+/, '')}`;

  return {
    ...location,
    pathname: `/${prefix}${localPathname}`,
  };
}

function generateKey(): string {
  return Math.random().toString(36).substring(2, 8);
}

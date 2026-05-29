import type { Path, Location as ILibLocation } from 'history';
import type { TTrikeInternalState, TTrikeIndex, TNavigationStoreState } from './types';

// Check if state is a valid TTrikeInternalState
export function isTrikeState(state: unknown): state is TTrikeInternalState {
  if (state === null || typeof state !== 'object') {
    return false;
  }
  const s = state as Record<string, unknown>;
  return s.index === 1 || s.index === 2 || s.index === 3;
}

// Create a TTrikeInternalState with controller data
export function createTrikeState(index: TTrikeIndex, navigationState?: TNavigationStoreState): TTrikeInternalState {
  const state: TTrikeInternalState = { index };
  if (navigationState) {
    state.navigationState = navigationState;
  }
  return state;
}

// Parse current window URL into Location object (state comes from controller, not browser)
export function createLocationFromWindowUrl(windowLocation: Path, state?: unknown): ILibLocation {
  return {
    pathname: windowLocation.pathname,
    search: windowLocation.search,
    hash: windowLocation.hash,
    key: generateKey(),
    state,
  };
}

// Generate a random key for location
export function generateKey(): string {
  return Math.random().toString(36).substring(2, 8);
}

// Build URL from path parts
export function createPath(location: Partial<Location>): string {
  const { pathname = '/', search = '', hash = '' } = location;
  return pathname + search + hash;
}

// Parse path string into location parts
export function parsePath(path: string): Partial<Location> {
  // TODO refactor from string parsing to `new URL`
  const result: Partial<Location> = {
    pathname: '/',
    search: '',
    hash: '',
  };

  if (!path) {
    return result;
  }

  let remaining = path;

  // Extract hash
  const hashIndex = remaining.indexOf('#');
  if (hashIndex >= 0) {
    result.hash = remaining.substring(hashIndex);
    remaining = remaining.substring(0, hashIndex);
  }

  // Extract search
  const searchIndex = remaining.indexOf('?');
  if (searchIndex >= 0) {
    result.search = remaining.substring(searchIndex);
    remaining = remaining.substring(0, searchIndex);
  }

  // Remaining is pathname
  if (remaining) {
    result.pathname = remaining;
  }

  return result;
}

// TODO refactor below, maybe make IndexController as separated entity

// Calculate next index for push
export function getNextIndex(current: TTrikeIndex): TTrikeIndex {
  if (current < 3) {
    return (current + 1) as TTrikeIndex;
  }
  return 3;
}

// Determine if push should be replaced (when at max index)
export function shouldReplace(current: TTrikeIndex): boolean {
  return current === 3;
}

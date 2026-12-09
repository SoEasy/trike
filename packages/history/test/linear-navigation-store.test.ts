import { describe, expect, it } from 'vitest';
import { createLinearNavigationStore } from '../src';

function location(pathname: string) {
  return {
    pathname,
    search: '',
    hash: '',
    state: null,
    key: pathname,
  };
}

describe('LinearNavigationStore', () => {
  it('stores linear entries and moves the cursor', () => {
    const store = createLinearNavigationStore();

    store.initialize(location('/'));
    store.onPush(location('/a'));
    store.onPush(location('/b'));

    expect(store.navigationState.entries.map((entry) => entry.location.pathname)).toEqual(['/', '/a', '/b']);
    expect(store.navigationState.cursor).toBe(2);

    const back = store.onGo(-1, 3);

    expect(back.targetLocation.pathname).toBe('/a');
    expect(back.actualDelta).toBe(-1);
    expect(store.navigationState.cursor).toBe(1);
  });
});

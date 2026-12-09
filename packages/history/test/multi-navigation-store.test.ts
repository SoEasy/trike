import { describe, expect, it } from 'vitest';
import { createMultiNavigationStore } from '../src';

function location(pathname: string) {
  return {
    pathname,
    search: '',
    hash: '',
    state: null,
    key: pathname,
  };
}

describe('MultiNavigationStore', () => {
  it('keeps separate linear history per window', () => {
    const store = createMultiNavigationStore();
    store.createWindow('window1');
    store.createWindow('window2');
    store.initialize(location('/window1'));

    store.onPush(location('/window1/path1'));
    store.activateWindow('window2');
    store.onPush(location('/window2/path2'));

    expect(store.navigationState.windows.window1.entries.map((entry) => entry.location.pathname)).toEqual(['/', '/path1']);
    expect(store.navigationState.windows.window2.entries.map((entry) => entry.location.pathname)).toEqual(['/', '/path2']);
    expect(store.currentLocation.pathname).toBe('/window2/path2');

    const back = store.onGo(-1, 2);

    expect(back.targetLocation.pathname).toBe('/window2');
    expect(store.navigationState.windows.window1.cursor).toBe(1);
    expect(store.navigationState.windows.window2.cursor).toBe(0);
  });

  it('keeps the active window on back from first frame by default', () => {
    const store = createMultiNavigationStore();
    store.createWindow('window1');
    store.createWindow('window2');
    store.activateWindow('window1');

    const back = store.onGo(-1, 2);

    expect(back.actualDelta).toBe(0);
    expect(store.navigationState.order).toEqual(['window1', 'window2']);
    expect(store.navigationState.activeWindowId).toBe('window1');
    expect(store.currentLocation.pathname).toBe('/window1');
  });

  it('closes the active window on back from first frame when canLeaveBack is true', () => {
    const store = createMultiNavigationStore();
    store.createWindow('window1', { canLeaveBack: true });
    store.createWindow('window2');
    store.activateWindow('window1');

    const back = store.onGo(-1, 2);

    expect(back.actualDelta).toBe(-1);
    expect(store.navigationState.order).toEqual(['window2']);
    expect(store.navigationState.activeWindowId).toBe('window2');
    expect(store.currentLocation.pathname).toBe('/window2');
  });
});

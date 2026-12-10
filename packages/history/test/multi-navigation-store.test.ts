import { describe, expect, it } from 'vitest';
import { createMultiNavigationStore, StaleNavigationTransitionError } from '../src';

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
  it.each(['/a/b/', 'a?b', 'a#b'])('rejects invalid prefix %s without invalidating a plan', (prefix) => {
    const store = createMultiNavigationStore();
    store.createWindow('one');
    store.onPush(location('/one/start'));
    const before = store.navigationState;
    const plan = store.prepareTransition({ type: 'push', location: location('/one/next') });
    expect(() => store.createWindow(prefix)).toThrow();
    expect(store.navigationState).toEqual(before);
    plan.commit();
    expect(store.currentLocation.pathname).toBe('/one/next');
  });

  it('normalizes external slashes and reuses existing windows', () => {
    const store = createMultiNavigationStore();
    expect(store.createWindow('/one/')).toBe('one');
    const plan = store.prepareTransition({ type: 'push', location: location('/one/next') });
    expect(store.createWindow('//one//')).toBe('one');
    plan.commit();
    expect(store.createWindow('///')).toBe('window1');
    expect(store.navigationState.order).toEqual(['one', 'window1']);
  });

  it.each([
    ['bad', 'a/b'], ['bad', 'a?b'], ['bad', 'a#b'], ['bad', '/bad/'],
    ['bad', ''], ['bad', 'other'],
  ])('rejects incompatible inactive snapshot pair %s / %s atomically', (id, prefix) => {
    const store = createMultiNavigationStore();
    store.createWindow('one');
    store.createWindow('two');
    store.onPush(location('/one/start'));
    const before = store.navigationState;
    const snapshot = structuredClone(before);
    snapshot.windows[id] = { ...snapshot.windows.two, prefix };
    snapshot.order.push(id);
    const original = structuredClone(snapshot);
    const plan = store.prepareTransition({ type: 'push', location: location('/one/next') });
    expect(() => store.resumeSession(snapshot)).toThrow(`key "${id}"`);
    expect(store.navigationState).toEqual(before);
    expect(snapshot).toEqual(original);
    plan.commit();
    expect(store.currentLocation.pathname).toBe('/one/next');
  });
  it.each(['constructor', 'toString', '__proto__'])('supports the complete lifecycle of %s', (id) => {
    const store = createMultiNavigationStore();
    store.createWindow('one');
    store.createWindow('two');
    const before = store.navigationState;
    expect(store.activateWindow(id)).toBe(false);
    expect(store.closeWindow(id)).toBe(false);
    expect(store.navigationState).toEqual(before);
    store.initialize(location(`/${id}/ignored`));
    expect(store.navigationState).toEqual(before);

    expect(store.createWindow(id)).toBe(id);
    expect(store.createWindow(id)).toBe(id);
    expect(store.navigationState.order).toEqual(['one', 'two', id]);
    expect(store.activateWindow(id)).toBe(true);
    store.initialize(location(`/${id}/initial`));
    expect(store.currentLocation.pathname).toBe(`/${id}/initial`);
    store.onPush(location(`/${id}/next`));
    store.onReplace(location(`/${id}/replaced`));
    expect(store.navigationState.windows[id].entries.map((entry) => entry.location.pathname)).toEqual(['/initial', '/replaced']);
    expect(store.closeWindow(id)).toBe(true);
    expect(store.closeWindow(id)).toBe(false);
    expect(store.navigationState.order).toEqual(['one', 'two']);
  });

  it.each(['constructor', 'toString', '__proto__'])('initializes an empty store with %s', (id) => {
    const store = createMultiNavigationStore();
    store.initialize(location(`/${id}/details`));
    expect(store.currentLocation.pathname).toBe(`/${id}/details`);
    expect(store.navigationState.windows[id].entries[0].location.pathname).toBe('/details');
  });

  it.each(['json', 'clone'])('preserves own special keys through %s and isolates arrays', (method) => {
    const store = createMultiNavigationStore();
    for (const id of ['constructor', 'toString', '__proto__']) {
      store.createWindow(id);
      store.onPush(location(`/${id}/first`));
      store.onPush(location(`/${id}/second`));
    }
    store.onGo(-1, 2);
    const snapshot = store.navigationState;
    const restoredSnapshot = method === 'json' ? JSON.parse(JSON.stringify(snapshot)) : structuredClone(snapshot);
    expect(Object.prototype.hasOwnProperty.call(restoredSnapshot.windows, '__proto__')).toBe(true);
    const restored = createMultiNavigationStore();
    restored.resumeSession(restoredSnapshot);
    expect(restored.navigationState).toEqual(snapshot);
    expect(restored.currentLocation.pathname).toBe('/__proto__/first');
    restoredSnapshot.windows.__proto__.entries.length = 0;
    expect(restored.navigationState.windows.__proto__.entries).toHaveLength(3);
    snapshot.windows.__proto__.entries.length = 0;
    expect(store.navigationState.windows.__proto__.entries).toHaveLength(3);
    expect(restored.activateWindow('constructor')).toBe(true);
    expect(restored.closeWindow('toString')).toBe(true);
    restored.onPush(location('/__proto__/after'));
    expect(restored.currentLocation.pathname).toBe('/__proto__/after');
  });

  it('ignores inherited snapshot entries and preserves prepared transition isolation', () => {
    const store = createMultiNavigationStore();
    store.createWindow('__proto__');
    store.createWindow('other');
    const snapshot = store.navigationState;
    const inherited = Object.create({ toString: snapshot.windows.other });
    Object.defineProperty(inherited, '__proto__', { value: snapshot.windows.__proto__, enumerable: true });
    inherited.other = snapshot.windows.other;
    store.resumeSession({ ...snapshot, windows: inherited });
    expect(store.activateWindow('toString')).toBe(false);
    expect(Object.keys(store.navigationState.windows)).toEqual(['__proto__', 'other']);
    const before = store.navigationState;
    const cancelled = store.prepareTransition({ type: 'push', location: location('/__proto__/cancelled') });
    expect(cancelled.targetLocation.pathname).toBe('/__proto__/cancelled');
    expect(store.navigationState).toEqual(before);
    const stale = store.prepareTransition({ type: 'replace', location: location('/__proto__/stale') });
    store.onPush(location('/__proto__/committed'));
    expect(() => stale.commit()).toThrow(StaleNavigationTransitionError);
    expect(() => cancelled.commit()).toThrow(StaleNavigationTransitionError);
    expect(store.currentLocation.pathname).toBe('/__proto__/committed');
  });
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

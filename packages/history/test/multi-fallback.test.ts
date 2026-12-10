import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMultiNavigationStore, createTrikeHistory } from '../src';
import { BrowserModel } from './helpers/browser';

const location = (pathname: string) => ({ pathname, search: '?q=1', hash: '#h', state: { id: 1 }, key: 'key' });
afterEach(() => vi.unstubAllGlobals());

describe('Fallback пути окна', () => {
  it.each(['push', 'replace'] as const)('сохраняет пути и метаданные при %s', (method) => {
    for (const [path, windowId, local, projected] of [
      ['/new-page', 'one', '/new-page', '/one/new-page'],
      ['new-page/details', 'one', 'new-page/details', '/one/new-page/details'],
      ['/unknown/details', 'one', '/unknown/details', '/one/unknown/details'],
      ['/two/details', 'two', '/details', '/two/details'],
      ['/', 'one', '/', '/one'],
    ]) {
      const store = createMultiNavigationStore();
      store.createWindow('one');
      store.createWindow('two');
      store.onPush(location('/two/existing'));
      store.activateWindow('one');
      const before = store.navigationState;
      const input = location(path);
      const plan = store.prepareTransition({ type: method, location: input });
      expect(store.navigationState).toEqual(before);
      expect(plan.targetLocation).toEqual({ ...input, pathname: projected });
      plan.commit();
      const state = store.navigationState;
      expect(state.activeWindowId).toBe(windowId);
      expect(state.windows[windowId].entries[state.windows[windowId].cursor].location).toEqual({
        ...input,
        pathname: local,
      });
      expect(state.windows[windowId === 'one' ? 'two' : 'one']).toEqual(
        before.windows[windowId === 'one' ? 'two' : 'one']
      );
      expect(store.currentLocation).toEqual(plan.targetLocation);
      const direct = createMultiNavigationStore();
      direct.resumeSession(before);
      direct[method === 'push' ? 'onPush' : 'onReplace'](input);
      expect(direct.navigationState).toEqual(state);
    }
  });

  it.each(['push', 'replace'] as const)('сохраняет правила истории при %s из середины', (method) => {
    const store = createMultiNavigationStore();
    store.createWindow('one');
    store.createWindow('two');
    store.onPush(location('/one/a'));
    store.onPush(location('/one/b'));
    store.onGo(-1, 2);
    const before = store.navigationState;
    store[method === 'push' ? 'onPush' : 'onReplace'](location('/unknown/details'));
    const state = store.navigationState;
    expect(state.windows.one.entries.map((entry) => entry.location.pathname)).toEqual(
      method === 'push' ? ['/', '/a', '/unknown/details'] : ['/', '/unknown/details', '/b']
    );
    expect(state.windows.one.cursor).toBe(method === 'push' ? 2 : 1);
    expect(state.windows.two).toEqual(before.windows.two);
    expect(store.canGoForward).toBe(method === 'replace');
  });

  it('сохраняет отдельные правила инициализации', () => {
    const empty = createMultiNavigationStore();
    empty.initialize(location('/unknown/details'));
    expect(empty.navigationState.activeWindowId).toBe('unknown');
    expect(empty.currentLocation).toEqual(location('/unknown/details'));
    const filled = createMultiNavigationStore();
    filled.createWindow('one');
    filled.createWindow('two');
    const before = filled.navigationState;
    filled.initialize(location('/unknown/details'));
    expect(filled.navigationState).toEqual(before);
  });

  it.each(['push', 'replace'] as const)('проецирует относительный путь через драйвер при %s', (method) => {
    const browser = new BrowserModel();
    const store = createMultiNavigationStore();
    store.createWindow('one');
    store.createWindow('two');
    const other = store.navigationState.windows.two;
    const history = createTrikeHistory(store);
    history[method]('new-page/details?q=1#h', { id: 1 });
    browser.flush();
    expect(history.location).toMatchObject({
      pathname: '/one/new-page/details',
      search: '?q=1',
      hash: '#h',
      state: { id: 1 },
      key: expect.any(String),
    });
    expect(browser.location.pathname + browser.location.search + browser.location.hash).toBe(
      '/one/new-page/details?q=1#h'
    );
    const state = store.navigationState;
    expect(state.activeWindowId).toBe('one');
    expect(state.windows.one.entries[state.windows.one.cursor].location).toEqual({
      ...history.location,
      pathname: 'new-page/details',
    });
    expect(state.windows.two).toEqual(other);
    expect(browser.history.state.navigationState).toEqual(state);
    history.destroy();
  });

  it.each(['push', 'replace'] as const)('сохраняет URL и снимок браузера после %s', (method) => {
    const browser = new BrowserModel();
    const store = createMultiNavigationStore();
    store.createWindow('one');
    store.createWindow('two');
    const history = createTrikeHistory(store);
    history[method]('/unknown/details?q=1#h', { id: 1 });
    browser.flush();
    const expected = history.location;
    expect(expected).toMatchObject({
      pathname: '/one/unknown/details',
      search: '?q=1',
      hash: '#h',
      state: { id: 1 },
      key: expect.any(String),
    });
    expect(browser.location.pathname + browser.location.search + browser.location.hash).toBe(
      '/one/unknown/details?q=1#h'
    );
    expect(browser.history.state.navigationState).toEqual(store.navigationState);
    const snapshot = structuredClone(browser.history.state);
    history.destroy();
    const restoredStore = createMultiNavigationStore();
    const restored = createTrikeHistory(restoredStore);
    browser.flush();
    expect(restored.location).toEqual(expected);
    expect(restoredStore.navigationState).toEqual(snapshot.navigationState);
    restored.destroy();
  });
});

import { Action } from 'history';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createLinearNavigationStore, createMultiNavigationStore, createTrikeHistory } from '../src';
import { BrowserModel } from './helpers/browser';

afterEach(() => vi.unstubAllGlobals());
const location = (pathname: string) => ({ pathname, search: '?a=1', hash: '#x', state: { id: 1 }, key: 'key' });

describe('Подготовленные переходы', () => {
  it.each(['linear', 'multi'] as const)('чисто готовит и однократно применяет план: %s', (kind) => {
    const store = kind === 'linear' ? createLinearNavigationStore() : createMultiNavigationStore();
    store.initialize(location(kind === 'linear' ? '/start' : '/one/start'));
    const before = store.navigationState;
    const plan = store.prepareTransition({
      type: 'push',
      location: location(kind === 'linear' ? '/next' : '/one/next'),
    });
    expect(store.navigationState).toEqual(before);
    expect(plan.actualDelta).toBe(1);
    const result = plan.commit();
    if ('entries' in result.navigationState) result.navigationState.entries.length = 0;
    else result.navigationState.windows.one.entries.length = 0;
    expect(store.currentLocation).toEqual(plan.targetLocation);
    expect(() => plan.commit()).toThrow();
    const stale = store.prepareTransition({ type: 'go', n: -1, fromIndex: 2 });
    store.onReplace(location(kind === 'linear' ? '/new' : '/one/new'));
    const changed = store.navigationState;
    expect(() => stale.commit()).toThrow();
    expect(store.navigationState).toEqual(changed);
  });

  it.each(['push', 'replace'] as const)('сохраняет исходный снимок до первого %s', (method) => {
    const browser = new BrowserModel();
    const history = createTrikeHistory(createLinearNavigationStore(), 5, { canLeaveGuard: () => false });
    const initial = history.location;
    history[method]('/next', { value: 1 });
    browser.flush();
    const root = browser.ownEntries[0];
    expect(new URL(root.url).pathname).toBe('/');
    expect(root.state.navigationState.cursor).toBe(0);
    expect(root.state.navigationState.entries).toEqual([{ location: initial }]);
    history.destroy();
    browser.cursor = browser.entries.indexOf(root);
    browser.location.href = root.url;
    const restored = createTrikeHistory(createLinearNavigationStore(), 5, { canLeaveGuard: () => false });
    expect(restored.location).toEqual(initial);
  });

  it('сохраняет исходный снимок перед программным go при создании служебной записи', () => {
    const browser = new BrowserModel();
    const store = createLinearNavigationStore();
    store.initialize(location('/a'));
    store.onPush(location('/b'));
    const original = store.navigationState;
    browser.entries[browser.cursor] = {
      url: 'https://example.test/b?a=1#x',
      state: {
        index: 1,
        navigationState: original,
        driverState: { maxIndex: 1 },
      },
    };
    browser.location.href = browser.entries[browser.cursor].url;
    const history = createTrikeHistory(createLinearNavigationStore(), 5, { canLeaveGuard: () => false });
    history.back();
    browser.flush();
    const root = browser.ownEntries[0];
    expect(new URL(root.url).pathname).toBe('/b');
    expect(root.state.navigationState).toEqual(original);
    expect(history.location.pathname).toBe('/a');
  });

  it('отклоняет план, устаревший во время подготовки служебной записи', () => {
    const browser = new BrowserModel();
    const store = createLinearNavigationStore();
    const history = createTrikeHistory(store, 5, { canLeaveGuard: () => false });
    const originalPush = browser.history.pushState;
    vi.spyOn(browser.history, 'pushState').mockImplementation((state, title, url) => {
      originalPush(state, title, url);
      store.onReplace(location('/external'));
    });
    const listener = vi.fn();
    history.listen(listener);
    history.push('/next');
    browser.flush();
    expect(store.currentLocation.pathname).toBe('/external');
    expect(store.navigationState.entries).toHaveLength(1);
    expect(listener).not.toHaveBeenCalled();
  });

  it('возвращает false, если blocker изменил store до commit перехода go', () => {
    const browser = new BrowserModel();
    const store = createLinearNavigationStore();
    const history = createTrikeHistory(store);
    history.push('/next');
    browser.flush();
    const listener = vi.fn();
    history.listen(listener);
    history.block((tx) => {
      store.onReplace(location('/external'));
    });
    expect(history.back()).toBe(false);
    browser.flush();
    expect(store.currentLocation.pathname).toBe('/external');
    expect(history.location.pathname).toBe('/next');
    expect(listener).not.toHaveBeenCalled();
  });

  it('возвращает false, пока go ждёт служебного перемещения к существующей записи', () => {
    const browser = new BrowserModel();
    const store = createLinearNavigationStore();
    store.initialize(location('/a'));
    store.onPush(location('/b'));
    const snapshot = store.navigationState;
    const state = { index: 1, navigationState: snapshot, driverState: { maxIndex: 2 } };
    browser.entries[browser.cursor] = { url: 'https://example.test/b?a=1#x', state };
    browser.entries.push({ url: 'https://example.test/b?a=1#x', state: { ...state, index: 2 } });
    browser.location.href = browser.entries[browser.cursor].url;
    const history = createTrikeHistory(createLinearNavigationStore(), 5, { canLeaveGuard: () => false });
    // Воспроизводим позицию 1 после восстановления, до начала служебного перехода к 2.
    const internals = history as unknown as { restoring: boolean; restoreTimer: number | null };
    window.clearTimeout(internals.restoreTimer!);
    internals.restoreTimer = null;
    internals.restoring = false;
    expect(history.back()).toBe(false);
    expect(history.location.pathname).toBe('/b');
    browser.flush();
    expect(history.location.pathname).toBe('/a');
  });

  it.each([4, 5] as const)('передаёт фактическую цель push и replace в V%s', (version) => {
    const browser = new BrowserModel();
    const store = createMultiNavigationStore();
    store.createWindow('one');
    const history = createTrikeHistory(store, version);
    const seen: Array<{ action: Action; location: ReturnType<typeof location> }> = [];
    if (version === 4)
      history.block((target, action) => {
        seen.push({ action, location: target as ReturnType<typeof location> });
        return true;
      });
    else {
      const install = () => {
        const unblock = history.block((tx) => {
          seen.push({ action: tx.action, location: tx.location as ReturnType<typeof location> });
          unblock(); tx.retry(); install();
        });
      };
      install();
    }
    history.push('/unknown/path?a=1#x', { id: 1 });
    browser.flush();
    expect(seen[0].action).toBe(Action.Push);
    expect(seen[0].location).toMatchObject({ ...history.location, key: expect.any(String) });
    expect(seen[0].location.pathname).toBe('/one/unknown/path');
    history.replace('/one/other?a=1#x', { id: 1 });
    browser.flush();
    expect(seen[1]).toEqual({ action: Action.Replace, location: { ...history.location, key: expect.any(String) } });
  });

  it('отказывает браузерному Back без закрытия окна и без уведомлений', () => {
    const browser = new BrowserModel();
    const store = createMultiNavigationStore({ canLeaveBack: true });
    store.createWindow('one');
    store.createWindow('two');
    const history = createTrikeHistory(store);
    history.push('/one/a');
    store.activateWindow('two');
    history.syncNavigationState();
    browser.flush();
    const before = store.navigationState;
    const listener = vi.fn();
    history.listen(listener);
    const blocker = vi.fn();
    history.block(blocker);
    browser.back();
    browser.flush();
    expect(blocker).toHaveBeenCalledOnce();
    expect(store.navigationState).toEqual(before);
    expect(listener).not.toHaveBeenCalled();
    expect(history.location.pathname).toBe('/two');
    expect(browser.location.pathname).toBe('/two');
  });

  it('не применяет устаревший план после изменения store в blocker', () => {
    new BrowserModel();
    const store = createLinearNavigationStore();
    const history = createTrikeHistory(store);
    const blocker = vi.fn((tx) => {
      store.onReplace(location('/changed'));
    });
    history.block(blocker);
    history.push('/blocked');
    expect(blocker).toHaveBeenCalledOnce();
    expect(store.currentLocation.pathname).toBe('/changed');
    expect(store.navigationState.entries).toHaveLength(1);
  });
  it.each([4, 5] as const)('передаёт цели программных и браузерных POP в V%s', (version) => {
    const browser = new BrowserModel();
    const history = createTrikeHistory(createLinearNavigationStore(), version);
    history.replace('/a?q=a#one', { id: 'a' });
    history.push('/b?q=b#two', { id: 'b' });
    browser.flush();
    const b = history.location;
    history.push('/c?q=c#three', { id: 'c' });
    browser.flush();
    const c = history.location;
    const targets: Array<typeof b> = [];
    let allow = false;
    if (version === 4)
      history.block((target, action) => {
        expect(action).toBe(Action.Pop);
        targets.push(target);
        return allow ? true : 'deny';
      });
    else {
      const install = () => {
        const unblock = history.block((tx) => {
          expect(tx.action).toBe(Action.Pop);
          targets.push(tx.location);
          if (allow) { unblock(); tx.retry(); install(); }
        });
      };
      install();
    }
    vi.mocked(window.confirm).mockReturnValue(false);
    expect(history.back()).toBe(false);
    browser.flush();
    expect(targets.pop()).toEqual(b);
    expect(history.location).toEqual(c);
    allow = true;
    history.back();
    browser.flush();
    expect(targets.pop()).toEqual(b);
    expect(history.location).toEqual(b);
    allow = false;
    history.forward();
    browser.flush();
    expect(targets.pop()).toEqual(c);
    expect(history.location).toEqual(b);
    browser.forward();
    browser.flush();
    expect(targets.pop()).toEqual(c);
    expect(history.location).toEqual(b);
    allow = true;
    browser.forward();
    browser.flush();
    expect(targets.pop()).toEqual(c);
    expect(history.location).toEqual(c);
    allow = false;
    browser.back();
    browser.flush();
    expect(targets.pop()).toEqual(b);
    expect(history.location).toEqual(c);
    allow = true;
    browser.back();
    browser.flush();
    expect(targets.pop()).toEqual(b);
    expect(history.location).toEqual(b);
  });

  it('использует цель пользовательского store после преобразования', () => {
    new BrowserModel();
    const store = createLinearNavigationStore();
    const prepare = store.prepareTransition.bind(store);
    vi.spyOn(store, 'prepareTransition').mockImplementation((command) =>
      prepare(
        command.type === 'push' ? { ...command, location: { ...command.location, pathname: '/mapped' } } : command
      )
    );
    const history = createTrikeHistory(store);
    const blocker = vi.fn((tx) => { unblock(); tx.retry(); });
    const unblock = history.block(blocker);
    history.push('/original?x=1#h', { id: 4 });
    expect(blocker.mock.calls[0][0].location).toMatchObject({ ...history.location, key: expect.any(String) });
    expect(history.location.pathname).toBe('/mapped');
  });
});

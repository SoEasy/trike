import { afterEach, describe, expect, it, vi } from 'vitest';
import { Action } from 'history';
import {
  LinearNavigationStore,
  TrikeHistory,
  createLinearNavigationStore,
  createMultiNavigationStore,
  createTrikeHistory,
} from '../src';
import { BrowserModel } from './helpers/browser';

afterEach(() => vi.unstubAllGlobals());

describe('Контракты API', () => {
  it.each([4, 5] as const)('сохраняет формат listen V%s и синхронные boolean', (version) => {
    const browser = new BrowserModel();
    const history = createTrikeHistory(createLinearNavigationStore(), version, { canLeaveGuard: () => false });
    const listener = vi.fn();
    history.listen(listener);
    history.push('/a');
    history.replace('/b');
    expect(history.back()).toBe(true);
    browser.flush();
    expect(history.forward()).toBe(true);
    browser.flush();
    expect(listener).toHaveBeenCalledTimes(4);
    const expectedActions = [Action.Push, Action.Replace, Action.Pop, Action.Pop];
    expectedActions.forEach((action, i) => {
      if (version === 4)
        expect(listener.mock.calls[i]).toEqual([expect.objectContaining({ pathname: expect.any(String) }), action]);
      else
        expect(listener.mock.calls[i]).toEqual([
          { action, location: expect.objectContaining({ pathname: expect.any(String) }) },
        ]);
    });
    history.back();
    browser.flush();
    listener.mockClear();
    expect(history.goBack()).toBe(false);
    expect(listener).not.toHaveBeenCalled();
    history.destroy();
  });

  it('поддерживает существующие формы конструктора и фабрики', () => {
    new BrowserModel();
    const a = new TrikeHistory(createLinearNavigationStore());
    a.destroy();
    const b = new TrikeHistory(createLinearNavigationStore(), 4);
    b.destroy();
    const c = new TrikeHistory(createLinearNavigationStore(), undefined, { canLeaveGuard: () => false });
    c.destroy();
    const d = createTrikeHistory(createLinearNavigationStore());
    d.destroy();
    const e = createTrikeHistory(createLinearNavigationStore(), 4);
    e.destroy();
    const f = createTrikeHistory(createLinearNavigationStore(), 5, { canLeaveGuard: () => Promise.resolve(false) });
    expect(f.back()).toBe(false);
  });

  it('явно отвергает старую глобальную настройку линейного хранилища', () => {
    expect(() => Reflect.construct(LinearNavigationStore, [{ canLeaveBack: true }])).toThrow('canLeaveGuard');
    expect(() => Reflect.apply(createLinearNavigationStore, null, [{ canLeaveBack: false }])).toThrow('canLeaveGuard');
    expect('shouldCreateBlockingEntry' in createLinearNavigationStore()).toBe(false);
    expect('shouldCreateBlockingEntry' in createMultiNavigationStore()).toBe(false);
  });

  it('сначала закрывает окно, затем спрашивает глобальный гард', () => {
    const browser = new BrowserModel();
    const guard = vi.fn(() => false);
    const store = createMultiNavigationStore({ canLeaveBack: true });
    store.createWindow('one');
    store.createWindow('two');
    const history = createTrikeHistory(store, 5, { canLeaveGuard: guard });
    store.activateWindow('two');
    history.syncNavigationState();
    browser.flush();
    expect(store.canGoBack).toBe(false);
    browser.back();
    browser.flush();
    expect(store.navigationState.order).toEqual(['one']);
    expect(guard).not.toHaveBeenCalled();
    expect(history.location.pathname).toBe('/one');
    expect(history.back()).toBe(false);
    expect(guard).toHaveBeenCalledTimes(1);
  });

  it.each([4, 5] as const)('block/unblock и beforeunload V%s не управляют гардом', (version) => {
    const browser = new BrowserModel();
    const guard = vi.fn(() => false);
    const history = createTrikeHistory(createLinearNavigationStore(), version, { canLeaveGuard: guard });
    const block = version === 4 ? 'confirm' : vi.fn((tx) => tx.retry());
    const unblock = history.block(block as any);
    const event = { preventDefault: vi.fn(), returnValue: undefined };
    browser.dispatch('beforeunload', event);
    expect(event.preventDefault).toHaveBeenCalled();
    expect(guard).not.toHaveBeenCalled();
    unblock();
    event.preventDefault.mockClear();
    browser.dispatch('beforeunload', event);
    expect(event.preventDefault).not.toHaveBeenCalled();
    history.push('/a');
    history.replace('/b');
    history.back();
    browser.flush();
    expect(guard).not.toHaveBeenCalled();
    expect(history.back()).toBe(false);
    expect(guard).toHaveBeenCalledTimes(1);
  });

  it('создаёт недостающую позицию после legacy-снимка вместо ожидания невозможного popstate', () => {
    const browser = new BrowserModel();
    const old = createTrikeHistory(createLinearNavigationStore());
    old.push('/next');
    old.back();
    browser.flush();
    old.destroy();
    browser.entries.splice(2);
    delete browser.entries[1].state.driverState;
    const history = createTrikeHistory(createLinearNavigationStore());
    expect(history.forward()).toBe(true);
    browser.flush();
    expect(browser.location.pathname).toBe('/next');
    expect(history.currentIndex).toBe(2);
    expect(history.back()).toBe(true);
    browser.flush();
    expect(browser.location.pathname).toBe('/');
  });
});

describe('Дополнительные нормативные сценарии', () => {
  it('первый push лениво готовит служебную запись без логического replace', () => {
    const browser = new BrowserModel();
    const guard = vi.fn(() => false);
    const store = createLinearNavigationStore();
    const push = vi.spyOn(store, 'onPush');
    const replace = vi.spyOn(store, 'onReplace');
    const history = createTrikeHistory(store, undefined, { canLeaveGuard: guard });
    expect(browser.ownEntries).toHaveLength(1);
    expect(guard).not.toHaveBeenCalled();
    history.push('/a');
    expect(push).toHaveBeenCalledTimes(1);
    expect(replace).not.toHaveBeenCalled();
    expect(store.navigationState.entries).toHaveLength(2);
    expect(browser.ownEntries).toHaveLength(3);
  });

  it('без предыдущей страницы не выдумывает назначение и не добавляет записи', () => {
    const browser = new BrowserModel();
    browser.entries.splice(0, 1);
    browser.cursor = 0;
    const history = createTrikeHistory(createLinearNavigationStore(), 5, { canLeaveGuard: () => true });
    expect(history.back()).toBe(true);
    browser.flush();
    expect(browser.commands).toEqual([-2]);
    expect(browser.location.pathname).toBe('/');
    expect(browser.ownEntries).toHaveLength(2);
  });

  it.each([4, 5] as const)(
    'при Promise-гарде V%s возвращает boolean и уведомляет только listenNavigation',
    (version) => {
      new BrowserModel();
      const history = createTrikeHistory(createLinearNavigationStore(), version, {
        canLeaveGuard: () => new Promise<boolean>(() => {}),
      });
      const listen = vi.fn();
      const navigation = vi.fn();
      history.listen(listen);
      history.listenNavigation(navigation);
      expect(history.back()).toBe(false);
      expect(history.goBack()).toBe(false);
      expect(history.go(-1)).toBe(false);
      expect(listen).not.toHaveBeenCalled();
      expect(navigation).toHaveBeenCalledTimes(3);
    }
  );

  it('при отсутствии гарда многоконное хранилище не блокирует уход с начальной границы', () => {
    const browser = new BrowserModel();
    const store = createMultiNavigationStore({ canLeaveBack: false });
    store.createWindow('one');
    store.createWindow('two');
    const history = createTrikeHistory(store);
    expect(history.back()).toBe(true);
    browser.flush();
    expect(browser.location.pathname).toBe('/previous');
    expect(store.navigationState.order).toEqual(['one', 'two']);
  });

  it('восстанавливает линейный снимок в середине вместе с ключами и обеими стрелками', () => {
    const browser = new BrowserModel();
    const oldStore = createLinearNavigationStore();
    const old = createTrikeHistory(oldStore);
    old.push('/a', { a: 1 });
    old.push('/b', { b: 2 });
    old.back();
    browser.flush();
    const snapshot = structuredClone(oldStore.navigationState);
    old.destroy();
    const store = createLinearNavigationStore();
    store.resumeSession(snapshot);
    expect(store.canGoBack).toBe(true);
    expect(store.canGoForward).toBe(true);
    expect(store.navigationState).toEqual(snapshot);
    expect(store.currentLocation.pathname).toBe('/a');
  });
});

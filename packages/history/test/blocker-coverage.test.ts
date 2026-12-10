import { afterEach, describe, expect, it, vi } from 'vitest';
import { createLinearNavigationStore, createTrikeHistory } from '../src';
import { BrowserModel } from './helpers/browser';

afterEach(() => vi.unstubAllGlobals());

describe('Охват блокировки переходов', () => {
  it.each([4, 5] as const)('проверяет все способы навигации до мутации в V%s', (version) => {
    const browser = new BrowserModel();
    const store = createLinearNavigationStore();
    const history = createTrikeHistory(store, version, { canLeaveGuard: () => false });
    history.replace('/a');
    history.push('/b');
    browser.flush();
    history.push('/c');
    browser.flush();
    let allow = false;
    let before = store.navigationState;
    const blocker = vi.fn(() => {
      expect(store.navigationState).toEqual(before);
      return allow;
    });
    let reinstall = () => {};
    if (version === 4) history.block(() => (blocker() ? null : 'deny'));
    else {
      let previous: (() => void) | undefined;
      const install = () => {
        previous?.();
        const unblock = history.block((tx) => {
          if (blocker()) { unblock(); tx.retry(); }
        });
        previous = unblock;
      };
      reinstall = install;
    }
    vi.mocked(window.confirm).mockReturnValue(false);
    const listener = vi.fn();
    const navigationListener = vi.fn();
    history.listen(listener);
    history.listenNavigation(navigationListener);
    const attempt = (fn: () => void, permitted: boolean) => {
      reinstall();
      allow = permitted;
      before = store.navigationState;
      const previous = history.location;
      blocker.mockClear();
      listener.mockClear();
      navigationListener.mockClear();
      fn();
      browser.flush();
      expect(blocker).toHaveBeenCalledOnce();
      if (permitted) {
        expect(listener).toHaveBeenCalledOnce();
        expect(navigationListener).toHaveBeenCalledOnce();
      } else {
        expect(store.navigationState).toEqual(before);
        expect(history.location).toEqual(previous);
        expect(browser.location.pathname).toBe(previous.pathname);
        expect(listener).not.toHaveBeenCalled();
        expect(navigationListener).not.toHaveBeenCalled();
      }
    };
    attempt(() => history.push('/d'), false);
    attempt(() => history.replace('/d'), false);
    attempt(() => history.replace('/c2'), true);
    attempt(() => history.push('/d'), true);
    attempt(() => history.goBack(), false);
    attempt(() => history.goBack(), true);
    attempt(() => history.goForward(), false);
    attempt(() => history.goForward(), true);
    attempt(() => browser.back(), false);
    attempt(() => browser.back(), true);
    attempt(() => browser.forward(), false);
    attempt(() => browser.forward(), true);
    history.destroy();
  });

  it('проверяет очередь после завершения служебного перемещения', () => {
    const browser = new BrowserModel();
    const store = createLinearNavigationStore();
    const history = createTrikeHistory(store, 5, { canLeaveGuard: () => false });
    history.push('/a');
    browser.flush();
    history.push('/b');
    browser.flush();
    const targets: string[] = [];
    const install = () => {
      const unblock = history.block((tx) => {
        targets.push(tx.location.pathname);
        unblock(); tx.retry(); install();
      });
    };
    install();
    history.back();
    history.push('/queued');
    browser.flush();
    expect(targets).toEqual(['/a', '/queued']);
    expect(history.location.pathname).toBe('/queued');
  });

  it('не вызывает blocker при служебном возврате и глобальном уходе', () => {
    const browser = new BrowserModel();
    const guard = vi.fn(() => false);
    const history = createTrikeHistory(createLinearNavigationStore(), 5, { canLeaveGuard: guard });
    history.push('/a');
    browser.flush();
    const blocker = vi.fn((tx) => { unblock(); tx.retry(); });
    const unblock = history.block(blocker);
    history.back();
    browser.flush();
    expect(blocker).toHaveBeenCalledOnce();
    blocker.mockClear();
    browser.back();
    browser.flush();
    expect(guard).toHaveBeenCalledOnce();
    expect(blocker).not.toHaveBeenCalled();
  });
});

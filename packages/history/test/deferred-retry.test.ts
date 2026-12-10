import { createMemoryHistory, type Transition } from 'history';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createLinearNavigationStore, createTrikeHistory } from '../src';
import { BrowserModel } from './helpers/browser';

afterEach(() => vi.unstubAllGlobals());

describe('Повтор заблокированной команды V5', () => {
  it.each(['push', 'replace', 'go'] as const)('совпадает с History 5.3.0 для %s', (method) => {
    const reference = createMemoryHistory();
    const browser = new BrowserModel();
    const store = createLinearNavigationStore();
    const history = createTrikeHistory(store);
    for (const path of ['/a', '/b']) { reference.push(path); history.push(path); browser.flush(); }
    let refTx!: Transition;
    let tx!: Transition;
    const refUnblock = reference.block((value) => { refTx = value; });
    const unblock = history.block((value) => { tx = value; });
    const refListener = vi.fn();
    const listener = vi.fn();
    reference.listen(refListener);
    history.listen(listener);
    if (method === 'go') { reference.go(-1); history.go(-1); }
    else { reference[method]('/next', { id: 3 }); history[method]('/next', { id: 3 }); }
    expect(tx.action).toBe(refTx.action);
    expect(tx.location.pathname).toBe(refTx.location.pathname);
    refUnblock(); unblock();
    expect(listener).not.toHaveBeenCalled();
    refTx.retry(); tx.retry(); browser.flush();
    expect(history.location.pathname).toBe(reference.location.pathname);
    expect(history.location.state ?? null).toEqual(reference.location.state ?? null);
    expect(listener).toHaveBeenCalledTimes(refListener.mock.calls.length);
  });

  it('повторно проверяет активный и заменённый blocker', () => {
    new BrowserModel();
    const history = createTrikeHistory(createLinearNavigationStore());
    let retry!: () => void;
    const first = vi.fn((tx: Transition) => { retry = tx.retry; });
    const unblock = history.block(first);
    history.push('/a');
    retry();
    expect(first).toHaveBeenCalledTimes(2);
    unblock();
    const second = vi.fn();
    history.block(second);
    retry();
    expect(second).toHaveBeenCalledOnce();
    expect(history.location.pathname).toBe('/');
  });

  it('поддерживает синхронное снятие и повтор и не исполняет retry после destroy', () => {
    const browser = new BrowserModel();
    const history = createTrikeHistory(createLinearNavigationStore());
    let retry!: () => void;
    const unblock = history.block((tx) => { retry = tx.retry; unblock(); tx.retry(); });
    const listener = vi.fn(); history.listen(listener);
    history.push('/a'); browser.flush();
    expect(history.location.pathname).toBe('/a');
    expect(listener).toHaveBeenCalledOnce();
    history.destroy(); retry(); browser.flush();
    expect(listener).toHaveBeenCalledOnce();
  });

  it('каждый повтор готовит новую команду после другой навигации', () => {
    const browser = new BrowserModel();
    const store = createLinearNavigationStore();
    const history = createTrikeHistory(store);
    let retry!: () => void;
    const unblock = history.block((tx) => { retry = tx.retry; });
    history.push('/a', { n: 1 }); unblock();
    const listener = vi.fn(); history.listen(listener);
    retry(); retry(); browser.flush();
    history.push('/b'); browser.flush(); retry(); browser.flush();
    expect(store.navigationState.entries.map((entry) => entry.location.pathname)).toEqual(['/', '/a', '/a', '/b', '/a']);
    expect(listener).toHaveBeenCalledTimes(4);
  });

  it.each(['back', 'forward'] as const)('браузерный %s восстанавливает курсор до двух синхронных повторов', (direction) => {
    const browser = new BrowserModel();
    const history = createTrikeHistory(createLinearNavigationStore());
    history.push('/a'); browser.flush(); history.push('/b'); browser.flush();
    if (direction === 'forward') { history.back(); browser.flush(); }
    const listener = vi.fn(); history.listen(listener);
    const blocker = vi.fn((tx: Transition) => { unblock(); tx.retry(); tx.retry(); });
    const unblock = history.block(blocker);
    browser[direction](); browser.flushOne();
    expect(listener).not.toHaveBeenCalled();
    browser.flush();
    expect(blocker).toHaveBeenCalledOnce();
    expect(listener).toHaveBeenCalledTimes(direction === 'back' ? 2 : 1);
    expect(history.location.pathname).toBe(direction === 'back' ? '/' : '/b');
    expect(browser.location.pathname).toBe(history.location.pathname);
  });

  it('повтор до и после восстановления браузерного POP использует актуальную дельту', () => {
    const browser = new BrowserModel();
    const history = createTrikeHistory(createLinearNavigationStore());
    history.push('/a'); browser.flush(); history.push('/b'); browser.flush();
    let retry!: () => void;
    const unblock = history.block((tx) => { retry = tx.retry; });
    const listener = vi.fn(); history.listen(listener);
    browser.back(); browser.flushOne(); unblock(); retry(); retry();
    expect(listener).not.toHaveBeenCalled();
    browser.flush();
    expect(history.location.pathname).toBe('/');
    expect(listener).toHaveBeenCalledTimes(2);
    history.push('/c'); browser.flush(); retry(); browser.flush();
    expect(history.location.pathname).toBe('/');
  });
});

describe('Сравнение с History 5.3.0', () => {
  it.each(['push', 'replace', 'go'] as const)('проверяет blocker при повторе %s и синхронное подтверждение', (method) => {
    const reference = createMemoryHistory();
    const browser = new BrowserModel();
    const history = createTrikeHistory(createLinearNavigationStore());
    reference.push('/a'); history.push('/a'); browser.flush();
    let refTx!: Transition; let tx!: Transition;
    const refFirst = vi.fn((value: Transition) => { refTx = value; });
    const first = vi.fn((value: Transition) => { tx = value; });
    const refUnblock = reference.block(refFirst); const unblock = history.block(first);
    if (method === 'go') { reference.go(-1); history.go(-1); }
    else { reference[method]('/b', { id: 2 }); history[method]('/b', { id: 2 }); }
    refTx.retry(); tx.retry();
    expect(first).toHaveBeenCalledTimes(refFirst.mock.calls.length);
    refUnblock(); unblock();
    const refSecond = vi.fn(); const second = vi.fn();
    const refUnblockSecond = reference.block(refSecond); const unblockSecond = history.block(second);
    refTx.retry(); tx.retry();
    expect(second).toHaveBeenCalledTimes(refSecond.mock.calls.length);
    refUnblockSecond(); unblockSecond();
    let refSync!: () => void; let sync!: () => void;
    refSync = reference.block((value) => { refSync(); value.retry(); });
    sync = history.block((value) => { sync(); value.retry(); });
    refTx.retry(); tx.retry(); browser.flush();
    expect(history.location.pathname).toBe(reference.location.pathname);
    expect(history.location.state ?? null).toEqual(reference.location.state ?? null);
  });

  it('не использует canLeaveGuard для подтверждения логического перехода', () => {
    const browser = new BrowserModel();
    const guard = vi.fn(() => false);
    const history = createTrikeHistory(createLinearNavigationStore(), 5, { canLeaveGuard: guard });
    history.push('/a'); browser.flush();
    let retry!: () => void;
    const unblock = history.block((tx) => { retry = tx.retry; });
    history.back(); unblock(); retry(); browser.flush();
    expect(history.location.pathname).toBe('/');
    expect(guard).not.toHaveBeenCalled();
  });
});

describe('Ошибка blocker при браузерном POP', () => {
  it.each([[4, 'back'], [4, 'forward'], [5, 'back'], [5, 'forward']] as const)(
    'восстанавливает курсор и обрабатывает следующие команды: V%s %s',
    (version, direction) => {
      const browser = new BrowserModel();
      const history = createTrikeHistory(createLinearNavigationStore(), version);
      history.push('/a'); browser.flush(); history.push('/b'); browser.flush();
      if (direction === 'forward') { history.back(); browser.flush(); }
      const before = history.location.pathname;
      const error = new Error('blocker failed');
      const unblock = version === 4
        ? history.block(() => { throw error; })
        : history.block(() => { throw error; });
      const listener = vi.fn(); history.listen(listener);
      browser[direction]();
      expect(() => browser.flushOne()).toThrow(error);
      unblock();
      history.push('/after');
      browser.flush();
      expect(history.location.pathname).toBe('/after');
      expect(browser.location.pathname).toBe('/after');
      expect(listener).toHaveBeenCalledOnce();
      expect(before).toBe(direction === 'back' ? '/b' : '/a');
    }
  );
});

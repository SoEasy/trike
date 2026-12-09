import { afterEach, describe, expect, it, vi } from 'vitest';
import { createLinearNavigationStore, createMultiNavigationStore, createTrikeHistory } from '../src';
import { BrowserModel } from './helpers/browser';

afterEach(() => vi.unstubAllGlobals());
function deferred() {
  let resolve!: (value: boolean) => void;
  const promise = new Promise<boolean>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe('Замечания кодревью canLeaveGuard', () => {
  it('закрывает окно браузерным Back без глобального гарда', () => {
    const browser = new BrowserModel();
    const store = createMultiNavigationStore({ canLeaveBack: true });
    store.createWindow('one');
    store.createWindow('two');
    const history = createTrikeHistory(store);
    history.push('/one/a');
    store.activateWindow('two');
    history.syncNavigationState();
    browser.flush();
    expect(store.canGoBack).toBe(false);
    browser.back();
    browser.flush();
    expect(store.navigationState.order).toEqual(['one']);
    expect(history.location.pathname).toBe('/one/a');
    expect(browser.location.pathname).toBe('/one/a');
    expect(browser.ownEntries.length).toBeLessThanOrEqual(3);
  });

  it.each([false, true, 'async'] as const)(
    'продолжает один гард=%s после повторного входа из браузерного события',
    async (answer) => {
      const browser = new BrowserModel();
      const pending = deferred();
      const guard = vi.fn(() => (answer === 'async' ? pending.promise : answer));
      const history = createTrikeHistory(createLinearNavigationStore(), 5, { canLeaveGuard: guard });
      history.replace('/draft');
      let repeated = false;
      const navigation = vi.fn((event) => {
        if (!repeated && event.source === 'browser') {
          repeated = true;
          expect(history.back()).toBe(false);
        }
      });
      const ordinary = vi.fn();
      history.listen(ordinary);
      history.listenNavigation(navigation);
      browser.back();
      browser.flushOne();
      expect(navigation.mock.calls.map(([event]) => event.source)).toEqual(['browser', 'programmatic']);
      browser.flush();
      expect(guard).toHaveBeenCalledTimes(1);
      if (answer === 'async') {
        pending.resolve(true);
        await Promise.resolve();
        browser.flush();
      }
      expect(ordinary).not.toHaveBeenCalled();
      if (answer === false) expect(browser.history.state.index).toBe(2);
      else expect(browser.location.pathname).toBe('/previous');
    }
  );

  it.each([false, true])('восстанавливает BFCache без лишнего Forward, устаревший pageshow-снимок=%s', (stale) => {
    const browser = new BrowserModel();
    const store = createLinearNavigationStore();
    const history = createTrikeHistory(store, 5, { canLeaveGuard: () => true });
    history.replace('/draft', { id: 8 });
    history.push('/next');
    history.back();
    browser.flush();
    const previousState = browser.history.state;
    history.back();
    browser.flush();
    const ordinary = vi.fn();
    const navigation = vi.fn();
    history.listen(ordinary);
    history.listenNavigation(navigation);
    browser.cursor++;
    browser.location.href = browser.entries[browser.cursor].url;
    const incomingState = browser.history.state;
    const staleState = stale ? vi.spyOn(browser.history, 'state', 'get').mockReturnValue(previousState) : undefined;
    browser.dispatch('pageshow', { persisted: true });
    staleState?.mockRestore();
    browser.dispatch('popstate', { state: incomingState });
    browser.flush();
    expect(history.location.pathname).toBe('/draft');
    expect(history.location.state).toEqual({ id: 8 });
    expect(history.currentIndex).toBe(2);
    expect(store.canGoForward).toBe(true);
    expect(ordinary).not.toHaveBeenCalled();
    expect(navigation).not.toHaveBeenCalled();
    browser.forward();
    browser.flush();
    expect(history.location.pathname).toBe('/next');
  });

  it.each([false, true])('новая попытка после несостоявшегося выхода, отмена браузером=%s', (cancelled) => {
    const browser = new BrowserModel();
    if (!cancelled) {
      browser.entries.splice(0, 1);
      browser.cursor = 0;
    }
    const go = browser.history.go;
    let shouldCancel = cancelled;
    browser.history.go = (delta) => {
      if (!shouldCancel || delta !== -2) go(delta);
    };
    const guard = vi.fn(() => true);
    const history = createTrikeHistory(createLinearNavigationStore(), 5, { canLeaveGuard: guard });
    expect(history.back()).toBe(true);
    browser.flush();
    shouldCancel = false;
    expect(history.back()).toBe(true);
    browser.flush();
    expect(guard).toHaveBeenCalledTimes(2);
    if (cancelled) expect(browser.location.pathname).toBe('/previous');
  });

  it('немедленно уведомляет о новой попытке после отказа во время возврата', async () => {
    const browser = new BrowserModel();
    const first = deferred();
    const second = deferred();
    const guard = vi.fn().mockReturnValueOnce(first.promise).mockReturnValue(second.promise);
    const history = createTrikeHistory(createLinearNavigationStore(), 5, { canLeaveGuard: guard });
    history.replace('/draft');
    const navigation = vi.fn();
    const ordinary = vi.fn();
    history.listenNavigation(navigation);
    history.listen(ordinary);
    history.back();
    browser.back();
    browser.flushOne();
    first.resolve(false);
    await Promise.resolve();
    expect(navigation).toHaveBeenCalledTimes(2);
    expect(history.back()).toBe(false);
    expect(navigation).toHaveBeenCalledTimes(3);
    expect(guard).toHaveBeenCalledTimes(1);
    browser.flush();
    expect(guard).toHaveBeenCalledTimes(2);
    second.resolve(false);
    await Promise.resolve();
    browser.flush();
    expect(ordinary).not.toHaveBeenCalled();
  });
});

describe('Границы восстановления и совместимости', () => {
  it('использует canGoBack у хранилища без canHandleBack', () => {
    const browser = new BrowserModel();
    const store = createLinearNavigationStore();
    Object.defineProperty(store, 'canHandleBack', { value: undefined });
    const history = createTrikeHistory(store);
    history.push('/a');
    history.back();
    browser.flush();
    expect(history.location.pathname).toBe('/');
    history.forward();
    browser.flush();
    expect(history.location.pathname).toBe('/a');
  });

  it('последовательно закрывает окна и только затем покидает сайт без гарда', () => {
    const browser = new BrowserModel();
    const store = createMultiNavigationStore({ canLeaveBack: true });
    store.createWindow('one');
    store.createWindow('two');
    store.createWindow('three');
    const history = createTrikeHistory(store);
    history.replace('/one/a');
    store.activateWindow('three');
    history.syncNavigationState();
    browser.flush();
    expect(store.canHandleBack).toBe(true);
    browser.back();
    browser.flush();
    expect(store.navigationState.order).toEqual(['one', 'two']);
    browser.back();
    browser.flush();
    expect(store.navigationState.order).toEqual(['one']);
    expect(store.canHandleBack).toBe(false);
    expect(history.currentIndex).toBe(1);
    browser.back();
    browser.flush();
    expect(browser.location.pathname).toBe('/previous');
    expect(browser.ownEntries.length).toBeLessThanOrEqual(3);
  });

  it('восстанавливается по pageshow без popstate и без публичных событий', () => {
    const browser = new BrowserModel();
    const history = createTrikeHistory(createLinearNavigationStore(), 5, { canLeaveGuard: () => true });
    history.replace('/draft');
    history.push('/next');
    history.back();
    browser.flush();
    history.back();
    browser.flush();
    const navigation = vi.fn();
    history.listenNavigation(navigation);
    browser.cursor++;
    browser.location.href = browser.entries[browser.cursor].url;
    browser.dispatch('pageshow', { persisted: true });
    browser.flush();
    expect(history.location.pathname).toBe('/draft');
    expect(history.currentIndex).toBe(2);
    expect(navigation).not.toHaveBeenCalled();
    browser.forward();
    browser.flush();
    expect(history.location.pathname).toBe('/next');
  });

  it('не принимает старое разрешение после pagehide и восстановления того же экземпляра', async () => {
    const browser = new BrowserModel();
    const answer = deferred();
    const guard = vi.fn().mockReturnValueOnce(answer.promise).mockReturnValue(false);
    const history = createTrikeHistory(createLinearNavigationStore(), 5, { canLeaveGuard: guard });
    history.replace('/draft');
    history.back();
    browser.dispatch('pagehide', { persisted: true });
    browser.dispatch('pageshow', { persisted: true });
    browser.dispatch('popstate', { state: browser.history.state });
    browser.flush();
    answer.resolve(true);
    await Promise.resolve();
    browser.flush();
    expect(browser.commands).not.toContain(-2);
    expect(history.back()).toBe(false);
    expect(guard).toHaveBeenCalledTimes(2);
  });

  it('destroy отменяет отложенное восстановление', () => {
    const browser = new BrowserModel();
    const history = createTrikeHistory(createLinearNavigationStore(), 5, { canLeaveGuard: () => true });
    history.back();
    browser.flush();
    browser.cursor++;
    browser.location.href = browser.entries[browser.cursor].url;
    browser.dispatch('pageshow', { persisted: true });
    history.destroy();
    const commands = [...browser.commands];
    browser.flush();
    expect(browser.commands).toEqual(commands);
  });
});

describe('Операции во время восстановления', () => {
  it.each(['push', 'replace', 'sync'])('отменяет новую попытку при завершении ранее поставленного %s', (operation) => {
    const browser = new BrowserModel();
    const old = createTrikeHistory(createLinearNavigationStore());
    old.push('/next');
    old.back();
    browser.flush();
    old.destroy();
    const guard = vi.fn(() => true);
    const history = createTrikeHistory(createLinearNavigationStore(), 5, { canLeaveGuard: guard });
    if (operation === 'push') history.push('/new');
    if (operation === 'replace') history.replace('/new');
    if (operation === 'sync') history.syncNavigationState();
    expect(history.back()).toBe(false);
    browser.flush();
    expect(guard).not.toHaveBeenCalled();
    expect(browser.location.pathname).not.toBe('/previous');
  });

  it('сохраняет явно синхронизированную смену активного окна во время восстановления', () => {
    const browser = new BrowserModel();
    const oldStore = createMultiNavigationStore();
    oldStore.createWindow('one');
    oldStore.createWindow('two');
    const old = createTrikeHistory(oldStore);
    old.push('/one/a');
    old.back();
    browser.flush();
    old.destroy();
    const store = createMultiNavigationStore();
    const history = createTrikeHistory(store, 5, { canLeaveGuard: () => false });
    store.activateWindow('two');
    history.syncNavigationState();
    browser.flush();
    expect(store.navigationState.activeWindowId).toBe('two');
    expect(history.location.pathname).toBe('/two');
    expect(browser.location.pathname).toBe('/two');
  });
});

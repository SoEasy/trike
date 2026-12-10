import { afterEach, describe, expect, it, vi } from 'vitest';
import { createLinearNavigationStore, createTrikeHistory } from '../src';
import { BrowserModel } from './helpers/browser';

afterEach(() => vi.unstubAllGlobals());
const deferred = () => {
  let resolve!: (value: boolean) => void;
  const promise = new Promise<boolean>((done) => {
    resolve = done;
  });
  return { promise, resolve };
};

describe('Граница истории', () => {
  it('сразу сообщает браузерную попытку, поглощает возврат и отказывает без listen', () => {
    const browser = new BrowserModel();
    const guard = vi.fn(() => false);
    const history = createTrikeHistory(createLinearNavigationStore(), 5, { canLeaveGuard: guard });
    history.replace('/edited', { draft: 1 });
    const ordinary = vi.fn();
    const navigation = vi.fn();
    history.listen(ordinary);
    history.listenNavigation(navigation);
    browser.back();
    browser.flushOne();
    expect(navigation).toHaveBeenCalledTimes(1);
    expect(navigation.mock.calls[0][0]).toMatchObject({ direction: 'back', source: 'browser', action: 'POP' });
    expect(navigation.mock.calls[0][0].from.location).toEqual(navigation.mock.calls[0][0].to.location);
    expect(guard).not.toHaveBeenCalled();
    browser.flush();
    expect(guard).toHaveBeenCalledTimes(1);
    expect(navigation).toHaveBeenCalledTimes(1);
    expect(navigation.mock.calls[0][0]).toMatchObject({ direction: 'back', source: 'browser', action: 'POP' });
    expect(ordinary).not.toHaveBeenCalled();
    expect(browser.location.pathname).toBe('/edited');
    expect(browser.history.state.index).toBe(2);
    expect(history.back()).toBe(false);
    expect(navigation.mock.calls[1][0].source).toBe('programmatic');
  });

  it('сообщает логический Forward между промежуточными записями с одинаковым физическим индексом', () => {
    const browser = new BrowserModel();
    const history = createTrikeHistory(createLinearNavigationStore());
    history.push('/a');
    history.push('/b');
    history.push('/c');
    history.back();
    browser.flush();
    history.back();
    browser.flush();
    expect(history.location.pathname).toBe('/a');
    const navigation = vi.fn();
    history.listenNavigation(navigation);

    expect(history.forward()).toBe(true);
    browser.flush();

    expect(navigation).toHaveBeenCalledTimes(1);
    const event = navigation.mock.calls[0][0];
    expect(event).toMatchObject({
      direction: 'forward',
      source: 'programmatic',
      action: 'POP',
      from: { location: { pathname: '/a' } },
      to: { location: { pathname: '/b' } },
    });
    expect(event.from.index).toBe(event.to.index);
    expect(history.location.pathname).toBe('/b');
  });

  it('резервирует один гард до подписчиков, повторные попытки не ставят выходы в очередь', async () => {
    const browser = new BrowserModel();
    const result = deferred();
    const guard = vi.fn(() => result.promise);
    const history = createTrikeHistory(createLinearNavigationStore(), undefined, { canLeaveGuard: guard });
    history.replace('/draft');
    let repeated = false;
    const events: unknown[] = [];
    history.listenNavigation((event) => {
      events.push(event);
      if (!repeated) {
        repeated = true;
        expect(history.back()).toBe(false);
      }
    });
    expect(history.back()).toBe(false);
    expect(guard).toHaveBeenCalledTimes(1);
    browser.back();
    browser.flush();
    expect(history.go(-1)).toBe(false);
    expect(events).toHaveLength(4);
    expect(guard).toHaveBeenCalledTimes(1);
    result.resolve(true);
    await Promise.resolve();
    browser.flush();
    expect(browser.commands.filter((delta) => delta === -2)).toHaveLength(1);
    expect(browser.location.pathname).toBe('/previous');
  });

  it('проходит Back → Forward по двум записям без гарда', () => {
    const browser = new BrowserModel();
    const history = createTrikeHistory(createLinearNavigationStore());
    history.push('/second', { value: 42 });
    expect(browser.ownEntries).toHaveLength(2);
    expect(history.back()).toBe(true);
    browser.flush();
    expect(history.location.pathname).toBe('/');
    expect(history.forward()).toBe(true);
    browser.flush();
    expect(history.location.state).toEqual({ value: 42 });
    expect(browser.location.pathname).toBe('/second');
    expect(history.forward()).toBe(false);
  });

  it('хранит длинную логическую историю в трёх физических записях', () => {
    const browser = new BrowserModel();
    const history = createTrikeHistory(createLinearNavigationStore(), 5, { canLeaveGuard: () => false });
    for (let i = 1; i <= 20; i++) history.push(`/page-${i}`);
    for (let i = 19; i >= 0; i--) {
      browser.back();
      browser.flush();
      expect(history.location.pathname).toBe(i ? `/page-${i}` : '/');
      expect(browser.location.pathname).toBe(history.location.pathname);
    }
    for (let i = 1; i <= 20; i++) {
      browser.forward();
      browser.flush();
      expect(history.location.pathname).toBe(`/page-${i}`);
    }
    expect(browser.ownEntries).toHaveLength(3);
    expect(browser.history.state.navigationState.entries).toHaveLength(21);
  });
});

describe('Разрешение и восстановление', () => {
  it('возвращает true при синхронном разрешении с готовым снимком', () => {
    const browser = new BrowserModel();
    const history = createTrikeHistory(createLinearNavigationStore(), 5, { canLeaveGuard: () => true });
    expect(history.back()).toBe(true);
    expect(browser.commands).toEqual([-2]);
    browser.flush();
    expect(browser.location.pathname).toBe('/previous');
  });

  it('обновляет позицию 1 перед программным уходом и восстанавливает данные через Forward', () => {
    const browser = new BrowserModel();
    const store = createLinearNavigationStore();
    const history = createTrikeHistory(store, 5, { canLeaveGuard: () => true });
    history.replace('/edited', { draft: 'latest' });
    history.push('/next', { value: 42 });
    history.back();
    browser.flush();
    const ordinary = vi.fn();
    const events = vi.fn();
    history.listen(ordinary);
    history.listenNavigation(events);
    expect(history.back()).toBe(false);
    browser.flush();
    expect(browser.location.pathname).toBe('/previous');
    expect(events).toHaveBeenCalledTimes(1);
    expect(ordinary).not.toHaveBeenCalled();
    history.destroy();
    browser.forward();
    browser.flush();
    const restoredStore = createLinearNavigationStore();
    const restored = createTrikeHistory(restoredStore, 5, { canLeaveGuard: () => false });
    browser.flush();
    expect(restored.location.pathname).toBe('/edited');
    expect(restored.location.state).toEqual({ draft: 'latest' });
    expect(restoredStore.canGoForward).toBe(true);
    restored.forward();
    browser.flush();
    expect(restored.location.state).toEqual({ value: 42 });
    expect(browser.ownEntries).toHaveLength(3);
  });

  it('актуализирует позицию 1 и после первой replace без предыдущего go', () => {
    const browser = new BrowserModel();
    const history = createTrikeHistory(createLinearNavigationStore(), 5, { canLeaveGuard: () => true });
    history.replace('/new-root', { updated: true });
    expect(history.back()).toBe(false);
    browser.flush();
    expect(browser.ownEntries[0].url).toBe('https://example.test/new-root');
    expect(browser.ownEntries[0].state.navigationState.entries[0].location.state).toEqual({ updated: true });
  });

  it('не вызывает store и слушателей повторно при служебном обходе', () => {
    const browser = new BrowserModel();
    const store = createLinearNavigationStore();
    const history = createTrikeHistory(store, 5, { canLeaveGuard: () => true });
    const prepare = vi.spyOn(store, 'prepareTransition');
    history.replace('/draft');
    const listen = vi.fn();
    history.listen(listen);
    history.back();
    browser.flush();
    expect(prepare.mock.calls.map(([command]) => command.type)).toEqual(['replace', 'go']);
    expect(listen).not.toHaveBeenCalled();
  });

  it('после reload использует новый гард и не принимает старое разрешение', async () => {
    const browser = new BrowserModel();
    const answer = deferred();
    const first = createTrikeHistory(createLinearNavigationStore(), 5, { canLeaveGuard: () => answer.promise });
    first.replace('/draft', { id: 7 });
    first.back();
    const snapshot = structuredClone(browser.history.state);
    expect(Object.keys(snapshot)).toEqual(['index', 'navigationState', 'driverState']);
    first.destroy();
    const guard = vi.fn(() => false);
    const restored = createTrikeHistory(createLinearNavigationStore(), undefined, { canLeaveGuard: guard });
    expect(guard).not.toHaveBeenCalled();
    answer.resolve(true);
    await Promise.resolve();
    browser.flush();
    expect(browser.location.pathname).toBe('/draft');
    expect(restored.location.state).toEqual({ id: 7 });
    expect(restored.back()).toBe(false);
    expect(guard).toHaveBeenCalledTimes(1);
  });

  it.each([false, true])('читает legacy-состояние с новым гардом=%s без четвёртой позиции', (guarded) => {
    const browser = new BrowserModel();
    const first = createTrikeHistory(createLinearNavigationStore());
    first.replace('/root', { draft: true });
    for (let i = 1; i <= 5; i++) first.push(`/p${i}`);
    first.go(-5);
    browser.flush();
    first.destroy();
    for (const entry of browser.ownEntries) delete entry.state.driverState;
    const store = createLinearNavigationStore();
    const restored = createTrikeHistory(store, 5, guarded ? { canLeaveGuard: () => false } : {});
    restored.replace('/root-updated', { draft: 'updated' });
    browser.flush();
    for (let i = 1; i <= 5; i++) {
      restored.forward();
      browser.flush();
    }
    expect(restored.location.pathname).toBe('/p5');
    expect(store.navigationState.entries[0].location.state).toEqual({ draft: 'updated' });
    expect(browser.ownEntries.length).toBeLessThanOrEqual(3);
  });

  it('syncNavigationState первой операцией не ждёт отсутствующую запись', () => {
    const browser = new BrowserModel();
    const history = createTrikeHistory(createLinearNavigationStore(), 5, { canLeaveGuard: () => false });
    history.syncNavigationState();
    browser.flush();
    expect(browser.history.state.index).toBe(2);
    expect(history.back()).toBe(false);
  });
});

describe('Ошибки и поколения проверки', () => {
  it.each(['throw', 'reject'])(
    'считает %s отказом, диагностирует один раз и разрешает новую проверку',
    async (kind) => {
      const browser = new BrowserModel();
      const error = vi.spyOn(console, 'error').mockImplementation(() => {});
      const guard = vi
        .fn()
        .mockImplementationOnce(() => {
          if (kind === 'throw') throw new Error('test');
          return Promise.reject(new Error('test'));
        })
        .mockReturnValue(false);
      const history = createTrikeHistory(createLinearNavigationStore(), 5, { canLeaveGuard: guard });
      expect(history.back()).toBe(false);
      await Promise.resolve();
      browser.flush();
      expect(error).toHaveBeenCalledTimes(1);
      expect(browser.history.state.index).toBe(2);
      expect(history.back()).toBe(false);
      expect(guard).toHaveBeenCalledTimes(2);
      error.mockRestore();
    }
  );

  it.each(['push', 'replace', 'forward', 'sync', 'destroy'])(
    'отменяет старое разрешение после %s',
    async (operation) => {
      const browser = new BrowserModel();
      const answer = deferred();
      const history = createTrikeHistory(createLinearNavigationStore(), 5, { canLeaveGuard: () => answer.promise });
      history.push('/next');
      history.back();
      browser.flush();
      history.back();
      if (operation === 'push') history.push('/new');
      if (operation === 'replace') history.replace('/new');
      if (operation === 'forward') history.forward();
      if (operation === 'sync') history.syncNavigationState();
      if (operation === 'destroy') history.destroy();
      browser.flush();
      answer.resolve(true);
      await Promise.resolve();
      browser.flush();
      expect(browser.commands).not.toContain(-2);
      expect(browser.location.pathname).not.toBe('/previous');
    }
  );

  it('старый ответ не снимает новую проверку', async () => {
    const browser = new BrowserModel();
    const old = deferred();
    const current = deferred();
    const guard = vi.fn().mockReturnValueOnce(old.promise).mockReturnValue(current.promise);
    const history = createTrikeHistory(createLinearNavigationStore(), 5, { canLeaveGuard: guard });
    history.back();
    history.replace('/new');
    history.back();
    old.resolve(true);
    await Promise.resolve();
    expect(history.back()).toBe(false);
    expect(guard).toHaveBeenCalledTimes(2);
    current.resolve(true);
    await Promise.resolve();
    browser.flush();
    expect(browser.commands.filter((delta) => delta === -2)).toHaveLength(1);
  });

  it('инвалидирует разрешение из подписчика до вызова гарда', () => {
    const browser = new BrowserModel();
    const guard = vi.fn(() => true);
    const history = createTrikeHistory(createLinearNavigationStore(), 5, { canLeaveGuard: guard });
    let changed = false;
    history.listenNavigation(() => {
      if (!changed) {
        changed = true;
        history.push('/new');
      }
    });
    expect(history.back()).toBe(false);
    browser.flush();
    expect(guard).not.toHaveBeenCalled();
    expect(history.location.pathname).toBe('/new');
  });
});

describe('Переходные состояния восстановления', () => {
  it('новый драйвер без гарда переносит начальную границу с 2 на 1', () => {
    const browser = new BrowserModel();
    const old = createTrikeHistory(createLinearNavigationStore(), 5, { canLeaveGuard: () => false });
    old.replace('/draft', { id: 8 });
    old.push('/next');
    old.back();
    browser.flush();
    old.destroy();
    const current = createTrikeHistory(createLinearNavigationStore());
    browser.flush();
    expect(current.currentIndex).toBe(1);
    expect(current.location.state).toEqual({ id: 8 });
    expect(current.back()).toBe(true);
    browser.flush();
    expect(browser.location.pathname).toBe('/previous');
    current.destroy();
    browser.forward();
    browser.flush();
    const restored = createTrikeHistory(createLinearNavigationStore());
    expect(restored.location.state).toEqual({ id: 8 });
    restored.forward();
    browser.flush();
    expect(restored.location.pathname).toBe('/next');
  });

  it('подготавливает стрелку Forward после восстановления legacy-снимка с длинной историей', () => {
    const browser = new BrowserModel();
    const old = createTrikeHistory(createLinearNavigationStore());
    for (let i = 1; i <= 4; i++) old.push(`/p${i}`);
    old.go(-4);
    browser.flush();
    old.destroy();
    browser.entries.splice(2);
    delete browser.entries[1].state.driverState;
    const current = createTrikeHistory(createLinearNavigationStore());
    current.forward();
    browser.flush();
    expect(current.location.pathname).toBe('/p1');
    expect(current.currentIndex).toBe(2);
    expect(browser.ownEntries).toHaveLength(3);
    browser.forward();
    browser.flush();
    expect(current.location.pathname).toBe('/p2');
    browser.forward();
    browser.flush();
    expect(current.location.pathname).toBe('/p3');
  });

  it('не вызывает гард при actualDelta=0 вне начальной границы', () => {
    const browser = new BrowserModel();
    const guard = vi.fn(() => true);
    const store = createLinearNavigationStore();
    const history = createTrikeHistory(store, 5, { canLeaveGuard: guard });
    history.push('/a');
    vi.spyOn(store, 'prepareTransition').mockReturnValue({
      targetLocation: store.currentLocation,
      actualDelta: 0,
      commit: () => ({ navigationState: store.navigationState, targetLocation: store.currentLocation, actualDelta: 0 }),
    });
    expect(history.back()).toBe(false);
    browser.flush();
    expect(guard).not.toHaveBeenCalled();
    expect(history.location.pathname).toBe('/a');
  });

  it('при синхронизации в середине служебного возврата не применяет старое разрешение', async () => {
    const browser = new BrowserModel();
    const answer = deferred();
    const history = createTrikeHistory(createLinearNavigationStore(), 5, { canLeaveGuard: () => answer.promise });
    history.replace('/draft');
    history.back();
    browser.back();
    browser.flushOne();
    history.replace('/new');
    answer.resolve(true);
    await Promise.resolve();
    browser.flush();
    expect(history.location.pathname).toBe('/new');
    expect(browser.location.pathname).toBe('/new');
    expect(browser.commands).not.toContain(-2);
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import { createLinearNavigationStore, createTrikeHistory } from '../src';
import { BrowserModel } from './helpers/browser';

afterEach(() => vi.unstubAllGlobals());

describe('Результат навигации', () => {
  it('go(0) не подготавливает переход и не вызывает побочных эффектов', () => {
    const browser = new BrowserModel();
    const store = createLinearNavigationStore();
    const history = createTrikeHistory(store);
    const prepare = vi.spyOn(store, 'prepareTransition');
    const pushState = vi.spyOn(browser.history, 'pushState');
    const replaceState = vi.spyOn(browser.history, 'replaceState');
    const ordinary = vi.fn();
    const navigation = vi.fn();
    history.listen(ordinary);
    history.listenNavigation(navigation);
    const snapshot = store.navigationState;
    const location = history.location;
    const commands = [...browser.commands];

    expect(history.go(0)).toBe(false);
    browser.flush();

    expect(prepare).not.toHaveBeenCalled();
    expect(store.navigationState).toEqual(snapshot);
    expect(history.location).toEqual(location);
    expect(browser.commands).toEqual(commands);
    expect(pushState).not.toHaveBeenCalled();
    expect(replaceState).not.toHaveBeenCalled();
    expect(ordinary).not.toHaveBeenCalled();
    expect(navigation).not.toHaveBeenCalled();
  });

  it('недоступный Forward не меняет состояние и не уведомляет подписчиков', () => {
    const browser = new BrowserModel();
    const store = createLinearNavigationStore();
    const history = createTrikeHistory(store);
    const ordinary = vi.fn();
    const navigation = vi.fn();
    history.listen(ordinary);
    history.listenNavigation(navigation);
    const snapshot = store.navigationState;
    const commands = [...browser.commands];

    expect(history.forward()).toBe(false);
    browser.flush();

    expect(store.navigationState).toEqual(snapshot);
    expect(browser.commands).toEqual(commands);
    expect(ordinary).not.toHaveBeenCalled();
    expect(navigation).not.toHaveBeenCalled();
  });

  it('логический Back между равными физическими индексами возвращает true без команды', () => {
    const browser = new BrowserModel();
    const history = createTrikeHistory(createLinearNavigationStore());
    history.push('/a');
    history.push('/b');
    history.push('/c');
    history.back();
    browser.flush();
    expect(history.location.pathname).toBe('/b');
    const index = browser.history.state.index;
    const commands = [...browser.commands];
    const ordinary = vi.fn();
    const navigation = vi.fn();
    history.listen(ordinary);
    history.listenNavigation(navigation);

    expect(history.back()).toBe(true);
    browser.flush();

    expect(history.location.pathname).toBe('/a');
    expect(browser.history.state.index).toBe(index);
    expect(browser.commands).toEqual(commands);
    expect(ordinary).toHaveBeenCalledTimes(1);
    expect(navigation).toHaveBeenCalledTimes(1);
    expect(navigation.mock.calls[0][0]).toMatchObject({
      direction: 'back', from: { location: { pathname: '/b' }, index }, to: { location: { pathname: '/a' }, index },
    });
  });
});

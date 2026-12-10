import { createElement } from 'react';
import { act, create } from 'react-test-renderer';
import { Link, Router } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createLinearNavigationStore, createTrikeHistory } from '../src';
import { BrowserModel } from './helpers/browser';

afterEach(() => vi.unstubAllGlobals());

describe('createHref', () => {
  it.each([4, 5] as const)('возвращает строки без изменений независимо от текущей локации V%s', (version) => {
    const browser = new BrowserModel();
    const history = createTrikeHistory(createLinearNavigationStore(), version);
    for (const current of ['/first?old=1#old', '/other/path?old=2#other']) {
      history.replace(current); browser.flush();
      for (const input of ['/details?q=1#top', '', 'relative/path', '../up', '?q=1', '#top', 'https://other.test/a?q=1#top']) {
        expect(history.createHref(input)).toBe(input);
      }
    }
    history.destroy();
  });

  it.each([4, 5] as const)('сохраняет сериализацию объектов и не вызывает побочных эффектов V%s', (version) => {
    const browser = new BrowserModel();
    const store = createLinearNavigationStore();
    const history = createTrikeHistory(store, version);
    history.push('/current?old=1#old', { id: 1 }); browser.flush();
    const listener = vi.fn();
    const navigationListener = vi.fn();
    history.listen(listener);
    history.listenNavigation(navigationListener);
    const prepare = vi.spyOn(store, 'prepareTransition');
    const pushState = vi.spyOn(window.history, 'pushState');
    const replaceState = vi.spyOn(window.history, 'replaceState');
    const before = { location: history.location, state: store.navigationState, index: history.currentIndex, action: history.action, href: browser.location.href, length: history.length };
    const input = Object.freeze({ pathname: '/orders', search: '?page=2', hash: '#list' });
    expect(history.createHref(input)).toBe('/orders?page=2#list');
    expect(history.createHref({})).toBe('/');
    expect(history.createHref({ pathname: '', search: 'q=1', hash: 'top' })).toBe('q=1top');
    expect(history.createHref({ search: '?', hash: '#' })).toBe('/?#');
    expect(history.createHref('?query')).toBe('?query');
    expect(input).toEqual({ pathname: '/orders', search: '?page=2', hash: '#list' });
    expect(history.location).toBe(before.location);
    expect(store.navigationState).toEqual(before.state);
    expect(history.currentIndex).toBe(before.index);
    expect(history.action).toBe(before.action);
    expect(browser.location.href).toBe(before.href);
    expect(history.length).toBe(before.length);
    expect(listener).not.toHaveBeenCalled();
    expect(navigationListener).not.toHaveBeenCalled();
    expect(prepare).not.toHaveBeenCalled();
    expect(pushState).not.toHaveBeenCalled();
    expect(replaceState).not.toHaveBeenCalled();
    history.destroy();
  });

  it('формирует href через React Router 5 Link', () => {
    const browser = new BrowserModel();
    const history = createTrikeHistory(createLinearNavigationStore(), 4);
    history.replace('/current'); browser.flush();
    const createHref = vi.spyOn(history, 'createHref');
    let tree!: ReturnType<typeof create>;
    act(() => { tree = create(createElement(Router, { history }, createElement(Link, { to: '/orders?page=2#list' }, 'Orders'))); });
    expect(tree.root.findByType('a').props.href).toBe('/orders?page=2#list');
    expect(createHref).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/orders', search: '?page=2', hash: '#list' }));
    act(() => tree.unmount());
    history.destroy();
  });
});

import { afterEach, expect, it, vi } from 'vitest';
import { createLinearNavigationStore, createTrikeHistory } from '../src';
import { BrowserModel } from './helpers/browser';

afterEach(() => vi.unstubAllGlobals());

it('согласует URL и снимок после двух браузерных Back через служебную позицию', () => {
  const browser = new BrowserModel();
  const store = createLinearNavigationStore();
  const history = createTrikeHistory(store);
  const check = (pathname: string, cursor: number) => {
    browser.flush();
    const snapshot = store.navigationState;
    expect(history.location.pathname).toBe(pathname);
    expect(browser.location.pathname).toBe(pathname);
    expect(snapshot.cursor).toBe(cursor);
    expect(snapshot.entries[cursor].location).toEqual(history.location);
    expect(browser.history.state.navigationState).toEqual(snapshot);
  };

  check('/', 0);
  history.push('/about');
  check('/about', 1);
  history.push('/');
  check('/', 2);
  history.push('/about/1');
  check('/about/1', 3);
  browser.back();
  check('/', 2);
  browser.back();
  check('/about', 1);
  history.destroy();
});

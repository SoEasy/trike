import { createMemoryHistory as createV4 } from 'history-v4';
import { createMemoryHistory as createV5 } from 'history';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createLinearNavigationStore, createTrikeHistory, LinearNavigationStore } from '../src';
import type { TNavigationStoreCommand } from '../src';
import { BrowserModel } from './helpers/browser';

afterEach(() => vi.unstubAllGlobals());

describe('Строковые назначения', () => {
  it.each([4, 5] as const)('сверяет push и replace с History V%s', (version) => {
    for (const method of ['push', 'replace'] as const) {
      for (const destination of ['?sort=1#top', '?sort=1', '#top', '', '/other?new=1#new']) {
        const browser = new BrowserModel();
        const store = createLinearNavigationStore();
        const history = createTrikeHistory(store, version);
        history.push('/nested/page?old=1#old'); browser.flush();
        const reference = version === 4 ? createV4({ initialEntries: ['/nested/page?old=1#old'] }) : createV5({ initialEntries: ['/nested/page?old=1#old'] });
        history[method](destination, { id: 1 });
        reference[method](destination, { id: 1 });
        browser.flush();
        const { key: _key, ...actual } = history.location;
        const { key: _referenceKey, ...expected } = reference.location;
        expect(actual).toEqual(expected);
        expect(store.currentLocation).toEqual(history.location);
        expect(browser.location.pathname + browser.location.search + browser.location.hash).toBe(expected.pathname + expected.search + expected.hash);
        history.destroy();
      }
    }
  });

  it.each([4, 5] as const)('разрешает строку из очереди от актуального pathname V%s', (version) => {
    const browser = new BrowserModel();
    const history = createTrikeHistory(createLinearNavigationStore(), version);
    history.push('/a?old#old'); browser.flush();
    history.push('/b'); browser.flush();
    history.back();
    history.replace('?queued#top');
    browser.flush();
    expect(history.location).toMatchObject({ pathname: '/a', search: '?queued', hash: '#top' });
    expect(browser.location.href).toBe('https://example.test/a?queued#top');
    history.destroy();
  });

  it.each([4, 5] as const)('использует локацию хранилища для URL и подписчиков V%s', (version) => {
    class TransformStore extends LinearNavigationStore {
      override prepareTransition(command: TNavigationStoreCommand) {
        if (command.type === 'push' || command.type === 'replace') {
          command = { ...command, location: { ...command.location, pathname: '/transformed' } };
        }
        return super.prepareTransition(command);
      }
    }
    const browser = new BrowserModel();
    const store = new TransformStore();
    const prepare = vi.spyOn(store, 'prepareTransition');
    const history = createTrikeHistory(store, version);
    const listener = vi.fn();
    const navigationListener = vi.fn();
    history.listen(listener);
    history.listenNavigation(navigationListener);
    for (const method of ['push', 'replace'] as const) {
      history[method]('?q=1#top'); browser.flush();
      expect(prepare.mock.lastCall?.[0]).toMatchObject({ type: method, location: { pathname: method === 'push' ? '/' : '/transformed', search: '?q=1', hash: '#top' } });
      expect(history.location).toMatchObject({ pathname: '/transformed', search: '?q=1', hash: '#top' });
      expect(browser.location.href).toBe('https://example.test/transformed?q=1#top');
      expect(version === 4 ? listener.mock.lastCall?.[0] : listener.mock.lastCall?.[0].location).toEqual(history.location);
      expect(navigationListener.mock.lastCall?.[0].to.location).toEqual(history.location);
    }
    history.destroy();
  });
});

import { createElement } from 'react';
import { act, create } from 'react-test-renderer';
import { Link, Router } from 'react-router-dom';
import { createMemoryHistory as createV4 } from 'history-v4';
import { createMemoryHistory as createV5 } from 'history';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createLinearNavigationStore, createMultiNavigationStore, createTrikeHistory, LinearNavigationStore } from '../src';
import type { TNavigationStoreCommand } from '../src';
import { BrowserModel } from './helpers/browser';

afterEach(() => vi.unstubAllGlobals());

describe('Объектные назначения', () => {
  it.each([4, 5] as const)('сверяет формы объектов с History V%s', (version) => {
    for (const method of ['push', 'replace'] as const) {
      for (const destination of [{}, { pathname: '' }, { pathname: undefined }, { search: undefined, hash: undefined },
        { search: 'page=2', hash: 'top' }, { pathname: '/orders', search: '?x', hash: '#y' }]) {
        const browser = new BrowserModel();
        const history = createTrikeHistory(createLinearNavigationStore(), version);
        const reference = version === 4 ? createV4({ initialEntries: ['/base'] }) : createV5({ initialEntries: ['/base'] });
        history.push('/base'); browser.flush();
        const input = Object.freeze({ ...destination });
        history[method](input, { id: 7 });
        reference[method](input, { id: 7 });
        browser.flush();
        const { key: _key, ...actual } = history.location;
        const { key: _refKey, ...expected } = reference.location;
        expect(actual).toEqual(expected);
        expect(history.location.key).toBeTruthy();
        expect(input).toEqual(destination);
        history.destroy();
      }
    }
  });

  it.each([4, 5] as const)('выбирает state и новый ключ V%s', (version) => {
    for (const method of ['push', 'replace'] as const) {
      for (const objectState of [undefined, null, { object: true }]) {
        const browser = new BrowserModel();
        const history = createTrikeHistory(createLinearNavigationStore(), version);
        const input = Object.freeze({ pathname: '/orders', search: 'page=2', hash: 'top', key: 'caller', state: objectState });
        history[method](input, { argument: true }); browser.flush();
        expect(history.location.state).toEqual(version === 4 && objectState !== undefined ? objectState : { argument: true });
        expect(history.location.key).not.toBe('caller');
        expect(browser.location.pathname + browser.location.search + browser.location.hash).toBe('/orders?page=2#top');
        history[method]({ state: objectState }); browser.flush();
        expect(history.location.state).toEqual(version === 4 ? objectState : null);
        history.destroy();
      }
    }
  });

  it.each([4, 5] as const)('разрешает объект в очереди от актуального pathname V%s', (version) => {
    const browser = new BrowserModel();
    const history = createTrikeHistory(createLinearNavigationStore(), version);
    history.push('/a'); browser.flush(); history.push('/b'); browser.flush();
    history.back();
    history.replace({ search: 'queued' });
    browser.flush();
    expect(history.location.pathname).toBe('/a');
    expect(browser.location.href).toBe('https://example.test/a?queued');
  });

  it('создаёт один ключ для одной попытки перехода', () => {
    new BrowserModel();
    const history = createTrikeHistory(createLinearNavigationStore());
    const random = vi.spyOn(Math, 'random');
    const destination = { pathname: '/orders', key: 'caller' };
    history.push(destination);
    expect(random).toHaveBeenCalledTimes(1);
    random.mockRestore();
  });

  it('использует преобразованную хранилищем локацию для URL и уведомления', () => {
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
    const history = createTrikeHistory(store);
    const listener = vi.fn(); history.listen(listener);
    history.push({ pathname: '/input', search: 'q=1' }); browser.flush();
    expect(prepare.mock.calls[0][0]).toMatchObject({ type: 'push', location: { pathname: '/input', search: 'q=1' } });
    expect(history.location.pathname).toBe('/transformed');
    expect(browser.location.href).toBe('https://example.test/transformed?q=1');
    expect(listener.mock.calls[0][0].location.pathname).toBe('/transformed');
    history.replace({ pathname: '/another', hash: 'top' }); browser.flush();
    expect(prepare.mock.calls[1][0]).toMatchObject({ type: 'replace', location: { pathname: '/another', hash: 'top' } });
    expect(history.location.pathname).toBe('/transformed');
    expect(browser.location.href).toBe('https://example.test/transformed#top');
  });

  it('передаёт объект многоконному хранилищу', () => {
    const browser = new BrowserModel();
    const store = createMultiNavigationStore(); store.createWindow('one');
    const history = createTrikeHistory(store, 4);
    history.push({ pathname: '/one/orders', search: 'q=1' }); browser.flush();
    expect(history.location.pathname).toBe('/one/orders');
    expect(browser.location.search).toBe('?q=1');
  });

  it.each(['push', 'replace'] as const)('Multi обрабатывает V5 %s с явно undefined pathname', (method) => {
    const browser = new BrowserModel();
    const store = createMultiNavigationStore(); store.createWindow('one');
    const prepare = vi.spyOn(store, 'prepareTransition');
    const history = createTrikeHistory(store, 5);
    const destination = { pathname: undefined, search: 'q=1', hash: 'top', key: 'caller' };
    history[method](destination, { id: 7 }); browser.flush();
    const command = prepare.mock.calls[0][0];
    expect(command).toMatchObject({ type: method, location: { pathname: undefined, search: 'q=1', hash: 'top', state: { id: 7 } } });
    if (command.type !== 'push' && command.type !== 'replace') throw new Error('Unexpected command');
    expect(command.location.key).not.toBe('caller');
    expect(history.location).toEqual({ pathname: '/one', search: 'q=1', hash: 'top', state: { id: 7 }, key: command.location.key });
    expect(browser.location.href).toBe('https://example.test/one?q=1#top');
    expect(destination).toEqual({ pathname: undefined, search: 'q=1', hash: 'top', key: 'caller' });
  });

  it('React Router 5 Link передаёт объект и state в V4', () => {
    const browser = new BrowserModel();
    const history = createTrikeHistory(createLinearNavigationStore(), 4);
    let tree!: ReturnType<typeof create>;
    act(() => { tree = create(createElement(Router, { history }, createElement(Link, { to: { pathname: '/orders', state: { id: 7 } } }, 'Orders'))); });
    const event = { button: 0, defaultPrevented: false, metaKey: false, altKey: false, ctrlKey: false, shiftKey: false, preventDefault: vi.fn() };
    act(() => { tree.root.findByType('a').props.onClick(event); browser.flush(); });
    expect(history.location.pathname).toBe('/orders');
    expect(history.location.state).toEqual({ id: 7 });
    expect(event.preventDefault).toHaveBeenCalled();
    tree.unmount();
  });
});

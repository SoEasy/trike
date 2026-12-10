import { createRequire } from 'node:module';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createLinearNavigationStore, createTrikeHistory } from '../src';
import { BrowserModel } from './helpers/browser';

const require = createRequire(import.meta.url);
const createMemoryHistory = require('history-v4/createMemoryHistory').default;

afterEach(() => vi.unstubAllGlobals());

describe('Семантика блокировки V4', () => {
  const cases: Array<[string, unknown[], boolean, string | undefined]> = [
    ['без аргумента', [], false, undefined],
    ['undefined', [undefined], false, undefined],
    ['null', [null], true, undefined],
    ['false', [false], false, undefined],
    ['true', [true], true, undefined],
    ['строка', ['подтвердить'], true, 'подтвердить'],
    ['пустая строка', [''], true, ''],
    ['callback false', [() => false], false, undefined],
    ['callback true', [() => true], true, undefined],
    ['callback null', [() => null], true, undefined],
    ['callback undefined', [() => undefined], true, undefined],
    ['callback void', [() => {}], true, undefined],
    ['callback строка', [() => 'подтвердить'], true, 'подтвердить'],
    ['callback пустая строка', [() => ''], true, ''],
  ];

  it.each(cases)('%s соответствует History 4.7.2 при обоих ответах', (_name, args, allow, message) => {
    for (const answer of [false, true]) {
      new BrowserModel();
      const history = createTrikeHistory(createLinearNavigationStore(), 4);
      const confirmation = vi.fn((_message: string, callback: (answer: boolean) => void) => callback(answer));
      const reference = createMemoryHistory({ getUserConfirmation: confirmation });
      vi.mocked(window.confirm).mockReturnValue(answer);
      Reflect.apply(history.block, history, args);
      Reflect.apply(reference.block, reference, args);
      history.push('/next');
      reference.push('/next');
      const expected = message === undefined ? allow : answer;
      expect(history.location.pathname === '/next').toBe(expected);
      expect(reference.location.pathname === '/next').toBe(expected);
      if (message !== undefined) {
        expect(window.confirm).toHaveBeenCalledExactlyOnceWith(message);
        expect(confirmation).toHaveBeenCalledOnce();
        expect(confirmation.mock.calls[0][0]).toBe(message);
      } else {
        expect(window.confirm).not.toHaveBeenCalled();
        expect(confirmation).not.toHaveBeenCalled();
      }
      history.destroy();
    }
  });

  it('считает false активным при beforeunload и снимает обработчик через unblock', () => {
    const browser = new BrowserModel();
    const history = createTrikeHistory(createLinearNavigationStore(), 4);
    const unblock = history.block(false);
    const event = { preventDefault: vi.fn(), returnValue: undefined };
    browser.dispatch('beforeunload', event);
    expect(event.preventDefault).toHaveBeenCalledOnce();
    unblock();
    browser.dispatch('beforeunload', event);
    expect(event.preventDefault).toHaveBeenCalledOnce();
    history.destroy();
  });

  it('не вызывает canLeaveGuard при решении логического перехода', () => {
    new BrowserModel();
    const guard = vi.fn(() => false);
    const history = createTrikeHistory(createLinearNavigationStore(), 4, { canLeaveGuard: guard });
    history.block(false);
    history.push('/next');
    expect(history.location.pathname).toBe('/');
    expect(guard).not.toHaveBeenCalled();
    history.destroy();
  });
});

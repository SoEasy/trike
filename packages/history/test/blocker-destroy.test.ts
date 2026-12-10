import { afterEach, describe, expect, it, vi } from 'vitest';
import { createLinearNavigationStore, createTrikeHistory } from '../src';
import { BrowserModel } from './helpers/browser';

afterEach(() => vi.unstubAllGlobals());

describe('Очистка блокировки при уничтожении', () => {
  it.each([4, 5] as const)('освобождает обработчик V%s и не затрагивает другой экземпляр', (version) => {
    const browser = new BrowserModel();
    const remove = vi.spyOn(window, 'removeEventListener');
    const first = createTrikeHistory(createLinearNavigationStore(), version);
    const unblock = version === 4 ? first.block('confirm' as never) : first.block((() => {}) as never);
    const before = { preventDefault: vi.fn(), returnValue: 'unchanged' };
    browser.dispatch('beforeunload', before);
    expect(before.preventDefault).toHaveBeenCalledOnce();

    first.destroy();
    expect(remove.mock.calls.filter(([type]) => type === 'beforeunload')).toHaveLength(1);
    const after = { preventDefault: vi.fn(), returnValue: 'unchanged' };
    browser.dispatch('beforeunload', after);
    expect(after.preventDefault).not.toHaveBeenCalled();
    expect(after.returnValue).toBe('unchanged');

    const second = createTrikeHistory(createLinearNavigationStore(), version);
    if (version === 4) second.block(false as never);
    else second.block((() => {}) as never);
    unblock();
    first.destroy();
    const active = { preventDefault: vi.fn(), returnValue: 'unchanged' };
    browser.dispatch('beforeunload', active);
    expect(active.preventDefault).toHaveBeenCalledOnce();
    expect(active.returnValue).toBe('');
    second.destroy();
  });

  it('старая функция снятия V4 не снимает повторно зарегистрированную блокировку', () => {
    const browser = new BrowserModel();
    const history = createTrikeHistory(createLinearNavigationStore(), 4);
    const oldUnblock = history.block('old');
    history.block(false);
    oldUnblock();
    const event = { preventDefault: vi.fn(), returnValue: 'unchanged' };
    browser.dispatch('beforeunload', event);
    expect(event.preventDefault).toHaveBeenCalledOnce();
    history.push('/blocked');
    expect(history.location.pathname).toBe('/');
    history.destroy();
    const after = { preventDefault: vi.fn(), returnValue: 'unchanged' };
    browser.dispatch('beforeunload', after);
    expect(after.preventDefault).not.toHaveBeenCalled();
    expect(after.returnValue).toBe('unchanged');
  });
});

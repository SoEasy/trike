import { createLinearNavigationStore, createTrikeHistory, TrikeHistory } from '../src';
import type { History as HistoryV4 } from 'history-v4';
import type { History as HistoryV5 } from 'history';
import { createElement } from 'react';
import { Router } from 'react-router-dom';
import type {
  ITrikeHistoryV4,
  ITrikeHistoryV5,
  TCanLeaveGuard,
  TTrikeHistoryOptions,
  ITrikeNavigationStore,
} from '../src';

// Файл проверяется tsc; функции не исполняются и не требуют браузера.
export function checkPublicTypes(store: ITrikeNavigationStore) {
  const guard: TCanLeaveGuard = () => Promise.resolve(false);
  const options: TTrikeHistoryOptions = { canLeaveGuard: guard };
  const a: ITrikeHistoryV5 = createTrikeHistory(store);
  const b: ITrikeHistoryV4 = createTrikeHistory(store, 4);
  const c: ITrikeHistoryV5 = createTrikeHistory(store, undefined, options);
  const d: ITrikeHistoryV4 = new TrikeHistory(store, 4, options);
  const e: ITrikeHistoryV5 = new TrikeHistory(store);
  const f: ITrikeHistoryV5 = new TrikeHistory(store, undefined, options);
  void f;
  const concreteV4 = new TrikeHistory(store, 4);
  const concreteV5 = new TrikeHistory(store, 5);
  for (const history of [a, b, concreteV4, concreteV5]) {
    const href: string = history.createHref('?page=2');
    history.createHref({ pathname: '/orders', search: '?page=2' });
    // @ts-expect-error Число не является адресом.
    history.createHref(42);
    void href;
  }
  a.listen(({ location, action }) => {
    void location;
    void action;
  });
  a.block(({ retry }) => retry());
  // @ts-expect-error V5 принимает обработчик перехода, а не строку.
  a.block('message');
  b.listen((location, action) => {
    void location;
    void action;
  });
  b.block();
  b.block(undefined);
  b.block(false);
  b.block(null);
  b.block('message');
  b.block(() => true);
  b.block(() => false);
  b.block(() => 'message');
  b.block(() => null);
  b.block(() => {});
  const historyV4: HistoryV4 = b;
  const historyV5: HistoryV5 = e;
  createElement(Router, { history: d });
  for (const history of [b, d]) {
    history.push('/orders', { id: 1 });
    history.replace({ pathname: '/orders', state: { id: 2 } });
  }
  for (const history of [a, e]) {
    history.push('/orders', { id: 1 });
    history.replace({ search: '?page=2' }, { id: 2 });
    // @ts-expect-error V5 не принимает state внутри объекта назначения.
    history.push({ pathname: '/orders', state: { id: 2 } });
  }
  void historyV4;
  void historyV5;
  const results: boolean[] = [c.back(), c.goBack(), c.go(-1), d.forward(), e.goForward()];
  // @ts-expect-error Глобальная опция удалена, нужен третий параметр драйвера.
  createLinearNavigationStore({ canLeaveBack: false });
  // @ts-expect-error Общий контракт не содержит глобальной блокирующей политики.
  store.shouldCreateBlockingEntry();
  // @ts-expect-error Back сохраняет синхронный boolean.
  const promise: Promise<boolean> = c.back();
  return { results, promise };
}

export function checkPreparationRequired(store: ITrikeNavigationStore) {
  const { prepareTransition: _prepare, ...legacy } = store;
  // @ts-expect-error Подготовка обязательна для пользовательского хранилища.
  const invalid: ITrikeNavigationStore = legacy;
  return invalid;
}

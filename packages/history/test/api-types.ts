import { createLinearNavigationStore, createTrikeHistory, TrikeHistory } from '../src';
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
  a.listen(({ location, action }) => {
    void location;
    void action;
  });
  b.listen((location, action) => {
    void location;
    void action;
  });
  b.block();
  b.block(undefined);
  b.block(false);
  b.block(() => true);
  // @ts-expect-error Поддержка void в публичном типе запланирована в отдельном изменении.
  b.block(() => {});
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

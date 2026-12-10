import { createLinearNavigationStore, createMultiNavigationStore, createTrikeHistory } from '../../src';

const scenario = new URLSearchParams(location.search).get('case') ?? 'reenter';
const bootId = Math.random().toString(36).slice(2);
const base = `/review.html?case=${scenario}`;
const answer = document.querySelector<HTMLSelectElement>('#answer')!;
if (scenario === 'bfcache' || scenario === 'cancel') answer.value = 'allow';
if (scenario === 'race') answer.value = 'async';
let guardCalls = 0;
let ordinaryCalls = 0;
let hasReentered = false;
let hasSimulatedRace = false;
let race: { immediateEvents: number; guardCallsBeforeBounce: number; nativeIndex: number } | undefined;
let resolve: ((value: boolean) => void) | undefined;
let unblock: (() => void) | undefined;
let lastResult: boolean | undefined;
const events: unknown[] = [];
const lifecycle: unknown[] = [];
const store = scenario === 'multi' ? createMultiNavigationStore({ canLeaveBack: true }) : createLinearNavigationStore();
if ('createWindow' in store) {
  store.createWindow('one');
  store.createWindow('two');
}
const history = createTrikeHistory<object, 5>(
  store,
  5,
  scenario === 'multi'
    ? {}
    : {
        canLeaveGuard: () => {
          guardCalls++;
          render();
          if (answer.value === 'async')
            return new Promise<boolean>((done) => {
              resolve = done;
            });
          return answer.value === 'allow';
        },
      }
);
history.listen(() => {
  ordinaryCalls++;
  render();
});
history.listenNavigation((event) => {
  events.push(event);
  if (scenario === 'reenter' && event.source === 'browser' && !hasReentered) {
    hasReentered = true;
    history.back();
  }
  if (scenario === 'race' && event.source === 'browser' && !hasSimulatedRace) {
    hasSimulatedRace = true;
    const finishFirstGuard = resolve;
    queueMicrotask(() => {
      finishFirstGuard?.(false);
      queueMicrotask(() => {
        const before = events.length;
        history.back();
        race = {
          immediateEvents: events.length - before,
          guardCallsBeforeBounce: guardCalls,
          nativeIndex: window.history.state.index,
        };
        render();
      });
    });
  }
  render();
});
function render() {
  document.querySelector('#scenario')!.textContent = `Сценарий: ${scenario}`;
  document.querySelector('#status')!.textContent = JSON.stringify(
    {
      bootId,
      scenario,
      guardCalls,
      ordinaryCalls,
      lastResult,
      index: history.currentIndex,
      url: location.href,
      location: history.location,
      store: store.navigationState,
      lifecycle,
      race,
      nativeLength: window.history.length,
    },
    null,
    2
  );
  document.querySelector('#events')!.textContent = JSON.stringify(events, null, 2);
}
function on(id: string, callback: () => void) {
  document.querySelector(id)!.addEventListener('click', () => {
    callback();
    render();
  });
}
on('#prepare', () => {
  if ('activateWindow' in store) {
    history.push('/one/a');
    store.activateWindow('two');
    history.syncNavigationState();
  } else {
    history.replace(`${base}&entry=draft`, { draft: 'latest' });
    if (scenario === 'bfcache') {
      history.push(`${base}&entry=next`, { page: 2 });
      history.back();
    }
  }
});
on('#back', () => {
  lastResult = history.back();
});
on('#forward', () => {
  lastResult = history.forward();
});
on('#yes', () => resolve?.(true));
on('#no', () => resolve?.(false));
on('#clear', () => {
  events.length = 0;
  ordinaryCalls = 0;
});
on('#refresh', render);
document.querySelector<HTMLInputElement>('#block')!.addEventListener('change', (event) => {
  unblock?.();
  unblock = (event.target as HTMLInputElement).checked ? history.block((tx) => { unblock?.(); tx.retry(); }) : undefined;
  render();
});
window.addEventListener('pageshow', (event) => {
  lifecycle.push({ type: event.type, persisted: event.persisted, index: window.history.state?.index });
  setTimeout(render, 0);
});
window.addEventListener('pagehide', (event) => {
  lifecycle.push({ type: event.type, persisted: event.persisted });
});
window.addEventListener('popstate', () => setTimeout(render, 0));
render();

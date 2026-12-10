import type { Action, Location } from 'history';
import { createLinearNavigationStore, createTrikeHistory } from '../../src';

const input = (id: string) => document.querySelector<HTMLInputElement>(id)!;
let activeVersion: 4 | 5 = 5;
const guardDisabled = new URLSearchParams(location.search).get('guard') === 'none';
const options = guardDisabled ? {} : { canLeaveGuard: () => false };
let store = createLinearNavigationStore();
let history = createTrikeHistory(store, 5, options);
let calls: unknown[] = [];
let confirmCalls = 0;
window.confirm = () => {
  confirmCalls++;
  return input('#decision').value === 'allow';
};
let events: unknown[] = [];
let unblock: (() => void) | undefined;
let retry: (() => void) | undefined;
function install() {
  unblock?.();
  const decision = input('#decision').value;
  if (decision === 'off') return;
  if (activeVersion === 4) {
    unblock = history.block(((location: Location, action: Action) => {
      calls.push({ location, action, state: store.navigationState });
      render();
      return decision === 'allow' ? null : 'deny';
    }) as never);
  } else {
    unblock = history.block((tx) => {
      calls.push({ location: tx.location, action: tx.action, state: store.navigationState });
      retry = tx.retry;
      if (decision === 'allow') {
        unblock?.();
        tx.retry();
      }
      render();
    });
  }
}
function render() {
  input('#status').textContent = JSON.stringify(
    {
      activeVersion,
      url: location.href,
      index: history.currentIndex,
      location: history.location,
      state: store.navigationState,
      nativeState: window.history.state,
      guardDisabled,
      calls,
      confirmCalls,
      events,
    },
    null,
    2
  );
}
function reset() {
  unblock?.();
  history.destroy();
  store = createLinearNavigationStore();
  activeVersion = Number(input('#version').value) as 4 | 5;
  history = createTrikeHistory(store, activeVersion as 5, options);
  calls = [];
  retry = undefined;
  confirmCalls = 0;
  events = [];
  history.listenNavigation((event) => {
    events.push(event);
    render();
  });
  install();
  render();
}
function on(id: string, fn: () => void) {
  input(id).addEventListener('click', () => {
    fn();
    render();
  });
}
input('#decision').addEventListener('change', install);
on('#reset', reset);
on('#push', () => history.push(input('#path').value));
on('#replace', () => history.replace(input('#path').value));
on('#back', () => {
  history.back();
});
on('#forward', () => {
  history.forward();
});
on('#native-back', () => window.history.back());
on('#native-forward', () => window.history.forward());
on('#clear', () => {
  calls = [];
  confirmCalls = 0;
  events = [];
});
on('#unblock', () => {
  unblock?.();
  unblock = undefined;
});
on('#retry', () => retry?.());
on('#retry-twice', () => {
  retry?.();
  retry?.();
});
on('#refresh', render);
window.addEventListener('popstate', () => setTimeout(render, 50));
reset();

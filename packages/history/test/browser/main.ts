import { createLinearNavigationStore, createTrikeHistory } from '../../src';

const mode = new URLSearchParams(location.search).get('mode') ?? 'deny';
const store = createLinearNavigationStore();
const events: unknown[] = [];
let guardCalls = 0;
let ordinaryCalls = 0;
let resolve: ((answer: boolean) => void) | undefined;
let lastResult: unknown;
const guard = () => {
  guardCalls++;
  render();
  if (mode === 'async')
    return new Promise<boolean>((done) => {
      resolve = done;
    });
  return mode === 'allow';
};
const history = createTrikeHistory(store, 5, mode === 'none' ? {} : { canLeaveGuard: guard });
history.listen(() => {
  ordinaryCalls++;
  render();
});
history.listenNavigation((event) => {
  events.push(event);
  render();
});
function render() {
  document.querySelector('#status')!.textContent = JSON.stringify(
    {
      mode,
      guardCalls,
      ordinaryCalls,
      lastResult,
      url: location.href,
      index: history.currentIndex,
      location: history.location,
      nativeState: window.history.state,
      nativeLength: window.history.length,
    },
    null,
    2
  );
  document.querySelector('#events')!.textContent = JSON.stringify(events, null, 2);
}
function on(id: string, fn: () => void) {
  document.querySelector(id)!.addEventListener('click', () => {
    fn();
    render();
  });
}
on('#prepare', () => history.replace(`/draft?mode=${mode}`, { draft: 'latest' }));
on('#push', () => history.push(`/next?mode=${mode}`, { page: 2 }));
on('#back', () => {
  lastResult = history.back();
});
on('#forward', () => {
  lastResult = history.forward();
});
on('#native-back', () => window.history.back());
on('#native-forward', () => window.history.forward());
on('#resolve-yes', () => resolve?.(true));
on('#resolve-no', () => resolve?.(false));
on('#clear', () => {
  events.length = 0;
  ordinaryCalls = 0;
});
on('#refresh', render);
window.addEventListener('popstate', () => setTimeout(render, 0));
window.addEventListener('pageshow', render);
render();

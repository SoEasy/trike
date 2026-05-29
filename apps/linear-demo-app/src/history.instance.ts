import { createLinearNavigationStore, createTrikeHistory } from '@trike/history';

// Create navigation store with canLeaveBack option
const navigationStore = createLinearNavigationStore({
  canLeaveBack: false,
});

// Create history with navigation store
export const myBrowserHistory = createTrikeHistory(navigationStore, 4);

myBrowserHistory.listenNavigation((event) => {
  console.log('Custom Event', event.direction, event.source);
});

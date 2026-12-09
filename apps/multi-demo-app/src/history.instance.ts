import { createMultiNavigationStore, createTrikeHistory } from '@trike/history';

export const navigationStore = createMultiNavigationStore({
  canLeaveBack: false,
});

navigationStore.createWindow('window1');
navigationStore.createWindow('window2');

export const myBrowserHistory = createTrikeHistory(navigationStore, 4, { canLeaveGuard: () => false });

myBrowserHistory.listenNavigation((event) => {
  console.log('Custom Event', event.direction, event.source);
});

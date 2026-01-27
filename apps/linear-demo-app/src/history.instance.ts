import { createTrikeHistory, createTrikeLocationController } from '@trike/history';

// Create controller with canLeaveBack option
const controller = createTrikeLocationController({
  canLeaveBack: false,
});

// Create history with controller
export const myBrowserHistory = createTrikeHistory<4>(controller, 4);

myBrowserHistory.listenNavigation((event) => {
  console.log('Custom Event', event.direction, event.source);
});

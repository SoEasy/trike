import { createLinearNavigationStore, createTrikeHistory } from '@trike/history';

// Политику ухода с сайта задаёт драйвер, хранилище управляет логическими записями.
const navigationStore = createLinearNavigationStore();

// Создаёт экземпляр истории с выбранным хранилищем навигации
export const myBrowserHistory = createTrikeHistory(navigationStore, 4, { canLeaveGuard: () => false });

myBrowserHistory.listenNavigation((event) => {
  console.log('Custom Event', event.direction, event.source);
});

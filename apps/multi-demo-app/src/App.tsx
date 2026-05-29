import { type JSX, useEffect, useState } from 'react';
import { myBrowserHistory, navigationStore } from './history.instance';
import './styles.css';

function App(): JSX.Element {
  const [, rerender] = useState(0);
  const [newWindowCanLeaveBack, setNewWindowCanLeaveBack] = useState(false);
  const state = navigationStore.navigationState;

  useEffect(() => {
    const unlistenHistory = myBrowserHistory.listen(() => {
      rerender((value) => value + 1);
    });
    const unlistenNavigation = myBrowserHistory.listenNavigation(() => {
      rerender((value) => value + 1);
    });

    return () => {
      unlistenHistory();
      unlistenNavigation();
    };
  }, []);

  const refresh = (): void => {
    rerender((value) => value + 1);
  };

  const createWindow = (): void => {
    const existing = new Set(navigationStore.navigationState.order);
    let index = existing.size + 1;

    while (existing.has(`window${index}`)) {
      index += 1;
    }

    const windowId = navigationStore.createWindow(`window${index}`, {
      canLeaveBack: newWindowCanLeaveBack,
    });
    navigationStore.activateWindow(windowId);
    myBrowserHistory.syncNavigationState();
    refresh();
  };

  return (
    <div className="app">
      <label>
        <input
          checked={newWindowCanLeaveBack}
          onChange={(event) => {
            setNewWindowCanLeaveBack(event.currentTarget.checked);
          }}
          type="checkbox"
        />{' '}
        canLeaveBack
      </label>
      <button onClick={createWindow}>новое окно</button>
      {state.order.map((windowId) => {
        return <WindowPanel key={windowId} windowId={windowId} refresh={refresh} />;
      })}
      <pre>{JSON.stringify({ location: myBrowserHistory.location, navigationState: state }, null, 2)}</pre>
    </div>
  );
}

function WindowPanel({ windowId, refresh }: { windowId: string; refresh: () => void }): JSX.Element {
  const state = navigationStore.navigationState;
  const windowState = state.windows[windowId];
  const isActive = state.activeWindowId === windowId;
  const currentEntry = windowState.entries[windowState.cursor];

  const activate = (): void => {
    navigationStore.activateWindow(windowId);
    myBrowserHistory.syncNavigationState();
    refresh();
  };

  const runAsActive = (action: () => void): void => {
    if (!navigationStore.activateWindow(windowId)) {
      return;
    }
    myBrowserHistory.syncNavigationState();
    action();
    refresh();
  };

  const push = (): void => {
    runAsActive(() => {
      const nextIndex = windowState.entries.length;
      myBrowserHistory.push(`/${windowState.prefix}/path${nextIndex}`, { windowId, type: 'push', value: nextIndex });
    });
  };

  const replace = (): void => {
    runAsActive(() => {
      const value = Date.now();
      myBrowserHistory.replace(`/${windowState.prefix}/replace${windowState.cursor}`, {
        windowId,
        type: 'replace',
        value,
      });
    });
  };

  const goBack = (): void => {
    runAsActive(() => {
      myBrowserHistory.goBack();
    });
  };

  const goForward = (): void => {
    runAsActive(() => {
      myBrowserHistory.goForward();
    });
  };

  const close = (): void => {
    if (navigationStore.closeWindow(windowId)) {
      myBrowserHistory.syncNavigationState();
      refresh();
    }
  };

  return (
    <div className={`window ${isActive ? 'active' : ''}`}>
      <h2>{windowId}</h2>
      <div>{isActive ? 'Активно' : 'не активно'}</div>
      <button onClick={activate}>Активировать</button>
      <button onClick={close}>Закрыть</button>
      <button onClick={push}>push</button>
      <button onClick={replace}>replace</button>
      <button onClick={goBack}>go back</button>
      <button onClick={goForward}>go forward</button>
      <pre>
        {JSON.stringify(
          {
            prefix: windowState.prefix,
            canLeaveBack: windowState.canLeaveBack,
            cursor: windowState.cursor,
            currentLocation: currentEntry.location,
            entries: windowState.entries,
          },
          null,
          2
        )}
      </pre>
    </div>
  );
}

export default App;

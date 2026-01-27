import { type JSX, useState } from 'react';
import { Link, Route, Router, Switch, useHistory, useLocation } from 'react-router-dom';
import { myBrowserHistory } from './history.instance';
import './styles.css';

function GoPanel({
  direction,
  history,
}: {
  direction: 'forward' | 'backward';
  history: typeof myBrowserHistory;
}): JSX.Element {
  return (
    <div>
      {[2, 3, 4, 5].map((index) => {
        return (
          <button
            onClick={() => {
              history.go((direction === 'backward' ? -1 : 1) * index);
            }}
          >
            Go {direction === 'backward' ? '-' : '+'}
            {index}
          </button>
        );
      })}
    </div>
  );
}

function HomePage(): JSX.Element {
  const [_, setCounter] = useState(0);
  const location = useLocation<unknown>();
  const historyInstance = useHistory();

  console.log('Rerender home');

  return (
    <div>
      home
      <button
        onClick={() => {
          setCounter((p) => {
            historyInstance.push('/', { v: p + 1 });
            return p + 1;
          });
        }}
      >
        Push state
      </button>
      <button
        onClick={() => {
          historyInstance.replace('/', { v: 99 });
        }}
      >
        Replace
      </button>
      <button
        onClick={() => {
          myBrowserHistory.goBack();
        }}
      >
        GoBack
      </button>
      <button
        onClick={() => {
          myBrowserHistory.goForward();
        }}
      >
        GoForward
      </button>
      <GoPanel direction="backward" history={myBrowserHistory} />
      <GoPanel direction="forward" history={myBrowserHistory} />
      <Link to="/about/1">About 1</Link>
      <code style={{ display: 'block', whiteSpace: 'pre-wrap' }}>{JSON.stringify(location, null, 2)}</code>
    </div>
  );
}

function AboutPage(): JSX.Element {
  console.log('Rerender about');
  return (
    <div>
      <h1>About</h1>
      <p>This is a demo application for trike library.</p>
    </div>
  );
}

function App(): JSX.Element {
  console.log('Rerender app');
  return (
    <Router history={myBrowserHistory}>
      <nav>
        <Link to="/">Home</Link>
        {' | '}
        <Link to="/about">About</Link>
      </nav>
      <Switch>
        <Route exact path="/" component={HomePage} />
        <Route path="/about" component={AboutPage} />
      </Switch>
    </Router>
  );
}

export default App;

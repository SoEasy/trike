import { vi } from 'vitest';

// Модель хранит отдельные снимки и доставляет popstate отдельной задачей браузера.
export class BrowserModel {
  entries: Array<{ url: string; state: any }> = [
    { url: 'https://example.test/previous', state: null },
    { url: 'https://example.test/', state: null },
  ];
  cursor = 1;
  readonly commands: number[] = [];
  private tasks: Array<() => void> = [];
  private timers = new Map<number, () => void>();
  private timerId = 0;
  private listeners = new Map<string, Set<(event: any) => void>>();
  readonly location = new URL(this.entries[this.cursor].url);
  readonly history = {
    get state() {
      return structuredClone(modelFor(this).entries[modelFor(this).cursor].state);
    },
    get length() {
      return modelFor(this).entries.length;
    },
    pushState: (state: unknown, _title: string, url: string) => {
      this.entries.splice(this.cursor + 1);
      this.entries.push({ state: structuredClone(state), url: new URL(url, this.location).href });
      this.cursor++;
      this.updateUrl();
    },
    replaceState: (state: unknown, _title: string, url: string) => {
      this.entries[this.cursor] = { state: structuredClone(state), url: new URL(url, this.location).href };
      this.updateUrl();
    },
    go: (delta: number) => {
      this.commands.push(delta);
      this.enqueueGo(delta);
    },
  };

  constructor() {
    models.set(this.history, this);
    vi.stubGlobal('window', {
      history: this.history,
      location: this.location,
      addEventListener: (type: string, fn: (event: any) => void) => {
        if (!this.listeners.has(type)) this.listeners.set(type, new Set());
        this.listeners.get(type)!.add(fn);
      },
      removeEventListener: (type: string, fn: (event: any) => void) => this.listeners.get(type)?.delete(fn),
      confirm: vi.fn(() => true),
      setTimeout: (callback: () => void) => {
        const id = ++this.timerId;
        this.timers.set(id, callback);
        this.tasks.push(() => {
          const task = this.timers.get(id);
          this.timers.delete(id);
          task?.();
        });
        return id;
      },
      clearTimeout: (id: number) => {
        this.timers.delete(id);
      },
    });
  }

  private updateUrl() {
    this.location.href = this.entries[this.cursor].url;
  }
  private enqueueGo(delta: number) {
    this.tasks.push(() => {
      const target = this.cursor + delta;
      if (target < 0 || target >= this.entries.length) return;
      this.cursor = target;
      this.updateUrl();
      this.dispatch('popstate', { state: this.history.state });
    });
  }
  back() {
    this.enqueueGo(-1);
  }
  forward() {
    this.enqueueGo(1);
  }
  dispatch(type: string, event: any) {
    for (const fn of [...(this.listeners.get(type) ?? [])]) fn(event);
  }
  flushOne() {
    this.tasks.shift()?.();
  }
  flush() {
    let count = 0;
    while (this.tasks.length) {
      if (++count > 100) throw new Error('Цикл служебных переходов');
      this.flushOne();
    }
  }
  get ownEntries() {
    return this.entries.filter((entry) => entry.state?.index);
  }
}
const models = new WeakMap<object, BrowserModel>();
function modelFor(history: object) {
  return models.get(history)!;
}

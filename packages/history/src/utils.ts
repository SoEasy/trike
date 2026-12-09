import type { Location as ILibLocation, Path } from 'history';
import type { TNavigationStoreState, TTrikeIndex, TTrikeInternalState } from './types';

// Проверяет, соответствует ли состояние типу TTrikeInternalState
export function isTrikeState(state: unknown): state is TTrikeInternalState {
  if (state === null || typeof state !== 'object') {
    return false;
  }
  const s = state as Record<string, unknown>;
  return s.index === 1 || s.index === 2 || s.index === 3;
}

// Создаёт TTrikeInternalState с данными хранилища навигации
export function createTrikeState(index: TTrikeIndex, navigationState?: TNavigationStoreState): TTrikeInternalState {
  const state: TTrikeInternalState = { index };
  if (navigationState) {
    state.navigationState = navigationState;
  }
  return state;
}

// Создаёт Location из текущего URL окна; состояние передаётся отдельно из хранилища навигации
export function createLocationFromWindowUrl(windowLocation: Path, state?: unknown): ILibLocation {
  return {
    pathname: windowLocation.pathname,
    search: windowLocation.search,
    hash: windowLocation.hash,
    key: generateKey(),
    state,
  };
}

// Генерирует случайный ключ локации
export function generateKey(): string {
  return Math.random().toString(36).substring(2, 8);
}

// Собирает URL из частей пути
export function createPath(location: Partial<Location>): string {
  const { pathname = '/', search = '', hash = '' } = location;
  return pathname + search + hash;
}

// Разбирает строку пути на части локации
export function parsePath(path: string): Partial<Location> {
  // TODO: заменить разбор строки на new URL
  const result: Partial<Location> = {
    pathname: '/',
    search: '',
    hash: '',
  };

  if (!path) {
    return result;
  }

  let remaining = path;

  // Извлекает фрагмент hash
  const hashIndex = remaining.indexOf('#');
  if (hashIndex >= 0) {
    result.hash = remaining.substring(hashIndex);
    remaining = remaining.substring(0, hashIndex);
  }

  // Извлекает строку запроса search
  const searchIndex = remaining.indexOf('?');
  if (searchIndex >= 0) {
    result.search = remaining.substring(searchIndex);
    remaining = remaining.substring(0, searchIndex);
  }

  // Оставшаяся часть — pathname
  if (remaining) {
    result.pathname = remaining;
  }

  return result;
}

// TODO: переработать код ниже; возможно, выделить IndexController в отдельную сущность

// Вычисляет следующий индекс для push
export function getNextIndex(current: TTrikeIndex): TTrikeIndex {
  if (current < 3) {
    return (current + 1) as TTrikeIndex;
  }
  return 3;
}

// Определяет, нужно ли заменить push на replace при достижении максимального индекса
export function shouldReplace(current: TTrikeIndex): boolean {
  return current === 3;
}

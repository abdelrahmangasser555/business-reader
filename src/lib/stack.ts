import { normalizePath, pathToUrl } from './paths';

/** A stack of open pages. Page identity is its repo path ('' = home). Pages are unique within a stack. */
export interface StackState {
  items: string[];
  focus: number;
}

export const MAX_STACK = 8;

function decodeItem(raw: string): string {
  try {
    const v = decodeURIComponent(raw);
    return v === '.' ? '' : normalizePath(v).replace(/\/$/, '');
  } catch {
    return '';
  }
}

/** Reads `/read/<focused path>?stack=a,b,c`. The focused page is always the pathname. */
export function parseStack(pathname: string, search: string): StackState {
  const m = /^\/read\/(.*)$/.exec(pathname);
  let focusPath = '';
  if (m) {
    try {
      focusPath = normalizePath(decodeURIComponent(m[1] ?? '')).replace(/\/$/, '');
    } catch {
      focusPath = '';
    }
  }
  const raw = /[?&]stack=([^&#]*)/.exec(search)?.[1];
  let items = raw ? raw.split(',').map(decodeItem) : [];
  items = items.filter((p, i) => items.indexOf(p) === i).slice(-MAX_STACK);
  const focus = items.indexOf(focusPath);
  if (focus < 0) return { items: [focusPath], focus: 0 };
  return { items, focus };
}

export function stackToUrl(s: StackState, hash = ''): string {
  const focusPath = s.items[s.focus] ?? '';
  const pathname = focusPath ? pathToUrl(focusPath) : '/';
  const search =
    s.items.length > 1 ? `?stack=${s.items.map((p) => encodeURIComponent(p || '.')).join(',')}` : '';
  return `${pathname}${search}${hash ? `#${hash}` : ''}`;
}

export function rootState(path: string): StackState {
  return { items: [path], focus: 0 };
}

/** Open `target` from the page `fromPath`: panes above it are dropped (branch replace). Already-open pages are just focused. */
export function pushState(s: StackState, fromPath: string | null, target: string): StackState {
  const existing = s.items.indexOf(target);
  if (existing >= 0) return { items: s.items, focus: existing };
  const from = fromPath == null ? s.focus : Math.max(0, s.items.indexOf(fromPath));
  let items = [...s.items.slice(0, from + 1), target];
  if (items.length > MAX_STACK) items = items.slice(items.length - MAX_STACK);
  return { items, focus: items.length - 1 };
}

/** "Back": closes the focused pane when it is the top of the stack, otherwise just moves focus one pane back. */
export function backState(s: StackState): StackState {
  if (s.items.length > 1 && s.focus === s.items.length - 1) {
    return { items: s.items.slice(0, -1), focus: s.items.length - 2 };
  }
  if (s.focus > 0) return { items: s.items, focus: s.focus - 1 };
  return s;
}

export function forwardState(s: StackState): StackState {
  return s.focus < s.items.length - 1 ? { items: s.items, focus: s.focus + 1 } : s;
}

export function canBack(s: StackState): boolean {
  return s.focus > 0;
}

export function canForward(s: StackState): boolean {
  return s.focus < s.items.length - 1;
}

/** Scroll `el` to the top of `scroller` without touching any other scroll container. */
export function scrollToIn(scroller: HTMLElement, el: HTMLElement, smooth = true): void {
  const top = el.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - 24;
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  scroller.scrollTo({ top: Math.max(0, top), behavior: smooth && !reduce ? 'smooth' : 'auto' });
}

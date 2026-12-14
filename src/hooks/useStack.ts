import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  backState,
  forwardState,
  parseStack,
  pushState,
  rootState,
  stackToUrl,
  type StackState,
} from '../lib/stack';

// URL (pathname + stack param) seen at each browser-history index, so "back" can use real history when it matches.
const urlAtIndex = new Map<number, string>();

function historyIndex(): number {
  const idx = (window.history.state as { idx?: number } | null)?.idx;
  return typeof idx === 'number' ? idx : 0;
}

export function useStack() {
  const location = useLocation();
  const navigate = useNavigate();
  const state = useMemo(() => parseStack(location.pathname, location.search), [location.pathname, location.search]);
  const hash = location.hash.replace(/^#/, '');
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    urlAtIndex.set(historyIndex(), location.pathname + location.search);
  }, [location.pathname, location.search, location.key]);

  const go = useCallback(
    (next: StackState, nextHash = '') => {
      navigate(stackToUrl(next, nextHash));
    },
    [navigate],
  );

  /** Sidebar / search / home: start a fresh stack. */
  const root = useCallback((path: string, h = '') => go(rootState(path), h), [go]);

  /** In-page reference: open on top of `fromPath`. */
  const push = useCallback(
    (fromPath: string | null, path: string, h = '') => go(pushState(stateRef.current, fromPath, path), h),
    [go],
  );

  const focusAt = useCallback(
    (i: number) => {
      const s = stateRef.current;
      if (i >= 0 && i < s.items.length && i !== s.focus) go({ items: s.items, focus: i });
    },
    [go],
  );

  const back = useCallback(() => {
    const s = stateRef.current;
    const next = backState(s);
    if (next === s) return;
    const target = stackToUrl(next);
    if (urlAtIndex.get(historyIndex() - 1) === target) navigate(-1);
    else navigate(target);
  }, [navigate]);

  const forward = useCallback(() => {
    const s = stateRef.current;
    const next = forwardState(s);
    if (next !== s) go(next);
    else if (urlAtIndex.has(historyIndex() + 1)) navigate(1);
  }, [go, navigate]);

  const replaceHash = useCallback(
    (h: string) => {
      navigate(stackToUrl(stateRef.current, h), { replace: true });
    },
    [navigate],
  );

  return { ...state, hash, root, push, focusAt, back, forward, replaceHash };
}

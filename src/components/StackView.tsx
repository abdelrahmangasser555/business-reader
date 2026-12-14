import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { PaneContext } from './PaneContext';

const SPINE = 44;
const TWO_PANE_MIN = 1240;
const EXIT_MS = 460;

export interface PaneMeta {
  title: string;
  icon: LucideIcon;
}

type Role = 'focus' | 'prev' | 'spine' | 'behind' | 'ahead';

interface Layout {
  role: Role;
  tf: string;
  from: string;
  exit: string;
  width: string;
  z: number;
  dim: number;
  active: boolean;
  depth: number;
}

function computeLayouts(items: string[], focus: number, W: number, desktop: boolean): Record<string, Layout> {
  const out: Record<string, Layout> = {};
  const n = items.length;
  if (!desktop) {
    items.forEach((p, i) => {
      const d = focus - i;
      const top = i > 0 ? 16 : 0;
      let tf: string;
      let role: Role;
      if (d === 0) {
        tf = `translate3d(0, ${top}px, 0) scale(1)`;
        role = 'focus';
      } else if (d > 0) {
        role = 'behind';
        tf = d === 1 ? 'translate3d(0, 0, 0) scale(0.94)' : 'translate3d(0, 0, 0) scale(0.88)';
      } else {
        role = 'ahead';
        tf = 'translate3d(0, 105%, 0) scale(1)';
      }
      out[p] = {
        role,
        tf,
        from: `translate3d(0, ${top + 56}px, 0) scale(0.985)`,
        exit: `translate3d(0, ${top + 64}px, 0) scale(0.985)`,
        width: '100%',
        z: i + 1,
        dim: role === 'behind' ? (d === 1 ? 0.28 : 0.5) : 0,
        active: role === 'focus',
        depth: d,
      };
    });
    return out;
  }

  const rightN = n - 1 - focus;
  const showPrev = W >= TWO_PANE_MIN && focus >= 1;
  const leftSpines = focus - (showPrev ? 1 : 0);
  const avail = Math.max(320, W - SPINE * leftSpines - SPINE * rightN);
  const wPrev = showPrev ? Math.min(520, Math.round(avail * 0.36)) : 0;
  const wFocus = avail - wPrev;
  items.forEach((p, i) => {
    let x: number;
    let role: Role;
    let w = wFocus;
    if (i < leftSpines) {
      x = i * SPINE;
      role = 'spine';
    } else if (showPrev && i === focus - 1) {
      x = leftSpines * SPINE;
      role = 'prev';
      w = wPrev;
    } else if (i === focus) {
      x = leftSpines * SPINE + wPrev;
      role = 'focus';
    } else {
      x = W - (n - i) * SPINE;
      role = 'spine';
    }
    out[p] = {
      role,
      tf: `translate3d(${x}px, 0, 0)`,
      from: `translate3d(${x + 40}px, 0, 0)`,
      exit: `translate3d(${x + 32}px, 0, 0)`,
      width: `${w}px`,
      z: i + 1,
      dim: 0,
      active: role === 'focus' || role === 'prev',
      depth: focus - i,
    };
  });
  return out;
}

interface StackViewProps {
  items: string[];
  focus: number;
  hash: string;
  meta: (path: string) => PaneMeta;
  onFocus: (index: number) => void;
  onBack: () => void;
  onOpen: (fromPath: string, path: string, hash?: string) => void;
  onReplaceHash: (hash: string) => void;
  renderPane: (path: string, isFocus: boolean) => ReactNode;
}

function insideHScroller(target: EventTarget | null, stop: HTMLElement): boolean {
  let el = target as HTMLElement | null;
  while (el && el !== stop) {
    if (el.scrollWidth > el.clientWidth + 2) {
      const ox = getComputedStyle(el).overflowX;
      if (ox === 'auto' || ox === 'scroll') return true;
    }
    el = el.parentElement;
  }
  return false;
}

export function StackView({ items, focus, hash, meta, onFocus, onBack, onOpen, onReplaceHash, renderPane }: StackViewProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [desktop, setDesktop] = useState(() => window.matchMedia('(min-width: 1024px)').matches);

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const on = () => setDesktop(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  useLayoutEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const layouts = useMemo(() => computeLayouts(items, focus, width, desktop), [items, focus, width, desktop]);

  // Panes that were just removed stay mounted for the exit animation.
  const itemsKey = items.join('\n');
  const lastRef = useRef({ items, layouts });
  const dragRef = useRef<{ path: string; tf: string; exit: string } | null>(null);
  const [ghostState, setGhostState] = useState<{ key: string; ghosts: Record<string, Layout> }>({ key: itemsKey, ghosts: {} });
  if (ghostState.key !== itemsKey) {
    const next = { ...ghostState.ghosts };
    for (const p of lastRef.current.items) {
      if (!items.includes(p)) {
        const l = lastRef.current.layouts[p];
        if (l) next[p] = l;
      }
    }
    for (const p of items) delete next[p];
    setGhostState({ key: itemsKey, ghosts: next });
  }
  const ghosts = ghostState.ghosts;
  const ghostCount = Object.keys(ghosts).length;
  useEffect(() => {
    lastRef.current = { items, layouts };
  });
  useEffect(() => {
    if (!ghostCount) return;
    const t = setTimeout(() => { setGhostState((s) => ({ ...s, ghosts: {} })); dragRef.current = null; }, EXIT_MS);
    return () => clearTimeout(t);
  }, [ghostCount, ghostState.key]);

  // Stable DOM order so panes are never re-parented (that would reset their scroll).
  const orderRef = useRef<string[]>([]);
  for (const p of [...items, ...Object.keys(ghosts)]) if (!orderRef.current.includes(p)) orderRef.current.push(p);
  orderRef.current = orderRef.current.filter((p) => items.includes(p) || p in ghosts);

  // Panes present on first render don't animate in.
  const bornRef = useRef(new Map<string, boolean>());
  const mountedRef = useRef(false);
  for (const p of items) if (!bornRef.current.has(p)) bornRef.current.set(p, mountedRef.current);
  useEffect(() => {
    mountedRef.current = true;
  }, []);

  // Move keyboard focus into the pane that became current.
  const prevFocusPath = useRef(items[focus]);
  const focusPath = items[focus] ?? '';
  useEffect(() => {
    if (prevFocusPath.current === focusPath) return;
    prevFocusPath.current = focusPath;
    const pane = hostRef.current?.querySelector<HTMLElement>(`[data-pane="${CSS.escape(focusPath)}"] .pane__scroll`);
    pane?.focus({ preventScroll: true });
  }, [focusPath]);

  // Mobile: swipe right or pull down to go back.
  const stateRef = useRef({ items, focus, onBack });
  stateRef.current = { items, focus, onBack };
  useEffect(() => {
    const host = hostRef.current;
    if (!host || desktop) return;
    let g: { x: number; y: number; t: number; mode: null | 'x' | 'y'; pane: HTMLElement; scroller: HTMLElement; dx: number; dy: number } | null = null;

    const onStart = (e: TouchEvent) => {
      g = null;
      const s = stateRef.current;
      if (e.touches.length !== 1 || s.focus < 1) return;
      const pane = host.querySelector<HTMLElement>('.pane[data-role="focus"]');
      const target = e.target as HTMLElement | null;
      if (!pane || !target || !pane.contains(target)) return;
      if (target.closest('.pdf__toolbar, input, select, textarea')) return;
      const scroller = pane.querySelector<HTMLElement>('.pane__scroll');
      if (!scroller) return;
      const t = e.touches[0]!;
      g = { x: t.clientX, y: t.clientY, t: performance.now(), mode: null, pane, scroller, dx: 0, dy: 0 };
    };
    const onMove = (e: TouchEvent) => {
      if (!g) return;
      const t = e.touches[0]!;
      const dx = t.clientX - g.x;
      const dy = t.clientY - g.y;
      if (!g.mode) {
        if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.5 && dx > 0 && !insideHScroller(e.target, g.pane)) g.mode = 'x';
        else if (dy > 12 && dy > Math.abs(dx) * 1.5 && g.scroller.scrollTop <= 0) g.mode = 'y';
        else if (Math.abs(dy) > 12 || Math.abs(dx) > 12) g = null;
        if (!g) return;
        if (g.mode) g.pane.style.transition = 'none';
      }
      if (!g.mode) return;
      if (e.cancelable) e.preventDefault();
      g.dx = g.mode === 'x' ? Math.max(0, dx) : 0;
      g.dy = g.mode === 'y' ? Math.max(0, dy) : 0;
      const base = g.pane.offsetTop; // 0, transform handles the 16px inset
      void base;
      g.pane.style.transform = `translate3d(${g.dx}px, ${16 + g.dy}px, 0)`;
    };
    const finish = (cancelled: boolean) => {
      if (!g || !g.mode) {
        g = null;
        return;
      }
      const { pane, mode, dx, dy, t } = g;
      const dist = mode === 'x' ? dx : dy;
      const v = dist / Math.max(1, performance.now() - t);
      const commit = !cancelled && (dist > 90 || (dist > 40 && v > 0.45));
      pane.style.transition = '';
      if (commit) {
        dragRef.current = {
          path: pane.dataset.pane ?? '',
          tf: mode === 'x' ? `translate3d(${dx}px, 16px, 0)` : `translate3d(0, ${16 + dy}px, 0)`,
          // Keep going the way the finger was moving, so the card never slides back.
          exit:
            mode === 'x'
              ? `translate3d(${Math.round(dx + Math.max(120, pane.clientWidth * 0.45))}px, 16px, 0) scale(0.985)`
              : `translate3d(0, ${Math.round(16 + dy + 140)}px, 0) scale(0.985)`,
        };
        stateRef.current.onBack();
      } else {
        // Settle back with the same soft curve as the rest of the stack (no snap).
        pane.style.transition = 'transform 0.38s cubic-bezier(0.22, 1, 0.36, 1)';
        pane.style.transform = 'translate3d(0, 16px, 0)';
      }
      setTimeout(() => {
        pane.style.transition = '';
        if (!commit) pane.style.transform = '';
      }, 420);
      g = null;
    };
    const onEnd = () => finish(false);
    const onCancel = () => finish(true);
    host.addEventListener('touchstart', onStart, { passive: true });
    host.addEventListener('touchmove', onMove, { passive: false });
    host.addEventListener('touchend', onEnd);
    host.addEventListener('touchcancel', onCancel);
    return () => {
      host.removeEventListener('touchstart', onStart);
      host.removeEventListener('touchmove', onMove);
      host.removeEventListener('touchend', onEnd);
      host.removeEventListener('touchcancel', onCancel);
    };
  }, [desktop]);

  const renderOne = useCallback(
    (path: string) => {
      const index = items.indexOf(path);
      const ghost = path in ghosts;
      const layout = ghost ? ghosts[path]! : layouts[path];
      const drag = ghost && dragRef.current?.path === path ? dragRef.current : null;
      if (!layout) return null;
      const m = meta(path);
      const Icon = m.icon;
      const isFocus = !ghost && index === focus;
      const spine = desktop ? layout.role === 'spine' : layout.role === 'behind';
      const style = {
        '--tf': layout.tf,
        '--tf-from': layout.from,
        '--tf-exit': layout.exit,
        ...(drag ? { '--tf-exit-from': drag.tf, '--tf-exit': drag.exit } : {}),
        '--dim': layout.dim,
        width: layout.width,
        zIndex: layout.z,
      } as CSSProperties;
      const cls = [
        'pane',
        bornRef.current.get(path) ? 'pane--enter' : '',
        ghost ? 'pane--exit' : '',
        drag ? 'pane--exit-drag' : '',
        items.length > 1 && isFocus && desktop ? 'pane--marked' : '',
      ]
        .filter(Boolean)
        .join(' ');
      return (
        <PaneShell
          key={path}
          path={path}
          index={index}
          total={items.length}
          className={cls}
          style={style}
          role={layout.role}
          mode={desktop ? 'desktop' : 'mobile'}
          root={index === 0}
          isFocus={isFocus}
          active={layout.active && !ghost}
          spine={spine && !ghost}
          title={m.title}
          icon={<Icon size={15} strokeWidth={1.9} />}
          hash={isFocus ? hash : ''}
          onFocus={() => onFocus(index)}
          onOpen={onOpen}
          onReplaceHash={onReplaceHash}
        >
          {renderPane(path, isFocus)}
        </PaneShell>
      );
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, ghosts, layouts, meta, focus, desktop, hash, onFocus, onOpen, onReplaceHash, renderPane],
  );

  const current = meta(items[focus] ?? '');
  return (
    <div className="stack" ref={hostRef} data-mode={desktop ? 'desktop' : 'mobile'} data-count={items.length}>
      {orderRef.current.map(renderOne)}
      <p className="sr-only" role="status" aria-live="polite">
        {items.length > 1 ? `${current.title}, page ${focus + 1} of ${items.length}` : current.title}
      </p>
    </div>
  );
}

interface PaneShellProps {
  path: string;
  index: number;
  total: number;
  className: string;
  style: CSSProperties;
  role: Role;
  mode: 'desktop' | 'mobile';
  root: boolean;
  isFocus: boolean;
  active: boolean;
  spine: boolean;
  title: string;
  icon: ReactNode;
  hash: string;
  onFocus: () => void;
  onOpen: (fromPath: string, path: string, hash?: string) => void;
  onReplaceHash: (hash: string) => void;
  children: ReactNode;
}

function PaneShell({ path, index, total, className, style, role, mode, root, isFocus, active, spine, title, icon, hash, onFocus, onOpen, onReplaceHash, children }: PaneShellProps) {
  const ref = useRef<HTMLElement>(null);
  const api = useMemo(
    () => ({
      path,
      isFocus,
      hash,
      paneRef: ref,
      open: (target: string, h?: string) => onOpen(path, target, h),
      replaceHash: onReplaceHash,
    }),
    [path, isFocus, hash, onOpen, onReplaceHash],
  );
  return (
    <section
      ref={ref}
      className={className}
      style={style}
      data-pane={path}
      data-role={role}
      data-mode={mode}
      data-root={root ? 'true' : undefined}
      aria-label={`${title}, page ${index + 1} of ${total}`}
      aria-current={isFocus ? 'page' : undefined}
    >
      <button
        type="button"
        className="pane__spine"
        onClick={onFocus}
        tabIndex={spine ? 0 : -1}
        aria-hidden={spine ? undefined : true}
        aria-label={`Go to ${title}, page ${index + 1} of ${total}`}
        title={title}
      >
        <span className="pane__spine-icon">{icon}</span>
        <span className="pane__spine-title">{title}</span>
        <span className="pane__spine-num">{index + 1}</span>
      </button>
      <div className="pane__body" inert={!active}>
        <div className="pane__scroll" tabIndex={-1}>
          <PaneContext.Provider value={api}>{children}</PaneContext.Provider>
        </div>
      </div>
    </section>
  );
}

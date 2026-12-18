import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { ChevronDown, List, Search, X } from 'lucide-react';
import { usePaneOptional } from './PaneContext';
import { scrollToIn } from '../lib/stack';

interface TocItem {
  id: string;
  text: string;
  level: number;
}

/** Search appears only when "On this page" lists more than this many sections. */
const SEARCH_MIN_SECTIONS = 3;

function tokensOf(query: string): string[] {
  return query.toLowerCase().split(/\s+/).filter(Boolean);
}

/** Every whitespace-separated token must appear somewhere in the heading (case-insensitive). */
function matches(text: string, tokens: string[]): boolean {
  const hay = text.toLowerCase();
  return tokens.every((t) => hay.includes(t));
}

/** Wraps each matched token occurrence in a subtle <mark>. */
function highlight(text: string, tokens: string[]): ReactNode {
  if (tokens.length === 0) return text;
  const lower = text.toLowerCase();
  const ranges: [number, number][] = [];
  for (const t of tokens) {
    let from = 0;
    for (;;) {
      const i = lower.indexOf(t, from);
      if (i < 0) break;
      ranges.push([i, i + t.length]);
      from = i + t.length;
    }
  }
  if (ranges.length === 0) return text;
  ranges.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const r of ranges) {
    const last = merged[merged.length - 1];
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else merged.push([r[0], r[1]]);
  }
  const out: ReactNode[] = [];
  let pos = 0;
  merged.forEach(([s, e], i) => {
    if (s > pos) out.push(text.slice(pos, s));
    out.push(
      <mark key={i} className="toc__mark">
        {text.slice(s, e)}
      </mark>,
    );
    pos = e;
  });
  if (pos < text.length) out.push(text.slice(pos));
  return out;
}

function headingText(n: HTMLElement): string {
  const clone = n.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('.heading-anchor').forEach((a) => a.remove());
  return clone.textContent?.trim() ?? '';
}

/**
 * "On this page" built from the rendered article (h2/h3) with scroll-spy.
 * - `rail`: sticky right rail on wide panes.
 * - `inline`: collapsible "On this page" block above the article on narrow panes (mobile / stacked panes).
 * Both get a section search when the page has more than 3 sections.
 */
export function Toc({ contentKey, variant = 'rail' }: { contentKey: string; variant?: 'rail' | 'inline' }) {
  const pane = usePaneOptional();
  const [items, setItems] = useState<TocItem[]>([]);
  const [active, setActive] = useState<string>('');
  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState(0);
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    // Reset the section search whenever the page (or its content) changes.
    setQuery('');
    setCursor(0);
    setOpen(false);
    const scope: ParentNode = pane?.paneRef.current ?? document;
    const root = pane?.paneRef.current?.querySelector<HTMLElement>('.pane__scroll') ?? null;
    let io: IntersectionObserver | null = null;
    let lastSig = '';
    const scan = () => {
      const nodes = Array.from(scope.querySelectorAll<HTMLElement>('.markdown-body h2[id], .markdown-body h3[id]'));
      const next = nodes.map((n) => ({
        id: n.id,
        text: headingText(n),
        level: n.tagName === 'H2' ? 2 : 3,
      }));
      const sig = next.map((it) => it.id + '\u0000' + it.text).join('\u0001');
      if (sig === lastSig) return;
      lastSig = sig;
      setItems(next);
      io?.disconnect();
      io = new IntersectionObserver(
        (entries) => {
          const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
          if (visible[0]) setActive(visible[0].target.id);
        },
        { root, rootMargin: '-24px 0px -65% 0px' },
      );
      nodes.forEach((n) => io!.observe(n));
    };
    // Markdown renders lazily (and diagrams re-render), so keep the list in sync with the article.
    scan();
    const mo = new MutationObserver(scan);
    mo.observe(scope, { childList: true, subtree: true, characterData: true });
    return () => {
      mo.disconnect();
      io?.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contentKey]);

  const searchable = items.length > SEARCH_MIN_SECTIONS;
  const tokens = useMemo(() => (searchable ? tokensOf(query) : []), [query, searchable]);
  const filtering = tokens.length > 0;
  const visible = useMemo(() => (filtering ? items.filter((it) => matches(it.text, tokens)) : items), [items, tokens, filtering]);

  useEffect(() => setCursor(0), [query]);

  useEffect(() => {
    if (!filtering) return;
    listRef.current?.querySelector<HTMLElement>('[data-cursor="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [cursor, filtering]);

  if (items.length < 2) return null;

  const jump = (it: TocItem | undefined) => {
    if (!it) return;
    const el = pane?.paneRef.current?.querySelector<HTMLElement>('#' + CSS.escape(it.id));
    const scroller = pane?.paneRef.current?.querySelector<HTMLElement>('.pane__scroll');
    if (el && scroller) scrollToIn(scroller, el);
    pane?.replaceHash(it.id);
    setActive(it.id);
    if (variant === 'inline') {
      setOpen(false);
      inputRef.current?.blur();
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setCursor((c) => Math.min(visible.length - 1, c + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setCursor((c) => Math.max(0, c - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      jump(visible[filtering ? cursor : 0]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      if (query) setQuery('');
      else e.currentTarget.blur();
    }
  };

  const listId = `toc-list-${variant}`;

  const body = (
    <>
      {searchable && (
        <div className="toc__search">
          <Search size={13} strokeWidth={2} className="toc__search-icon" aria-hidden />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Search sections…"
            aria-label="Search sections on this page"
            aria-controls={listId}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
          />
          {query && (
            <button
              type="button"
              className="toc__search-clear"
              aria-label="Clear section search"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
            >
              <X size={12} strokeWidth={2.2} aria-hidden />
            </button>
          )}
        </div>
      )}
      <ul id={listId}>
        {filtering && visible.length === 0 && (
          <li className="toc__empty" role="status">
            No matching sections
          </li>
        )}
        {visible.map((it, i) => {
          const isCursor = filtering && i === cursor;
          return (
            <li
              key={it.id}
              data-cursor={isCursor || undefined}
              className={`toc__item toc__item--l${it.level}${active === it.id ? ' is-active' : ''}${isCursor ? ' is-cursor' : ''}`}
            >
              <a
                href={`#${it.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  jump(it);
                }}
              >
                {filtering ? highlight(it.text, tokens) : it.text}
              </a>
            </li>
          );
        })}
      </ul>
    </>
  );

  if (variant === 'inline') {
    return (
      <nav className={`toc toc--inline${open ? ' is-open' : ''}`} aria-label="On this page">
        <button type="button" className="toc__toggle" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <List size={14} strokeWidth={2} aria-hidden />
          <span>On this page</span>
          <span className="toc__count">{items.length}</span>
          <ChevronDown size={14} strokeWidth={2} className="toc__chevron" aria-hidden />
        </button>
        {open && <div className="toc__panel">{body}</div>}
      </nav>
    );
  }

  return (
    <nav className="toc" aria-label="On this page">
      <p className="toc__label">On this page</p>
      {body}
    </nav>
  );
}

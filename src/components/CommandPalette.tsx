import { useEffect, useMemo, useRef, useState } from 'react';
import { CornerDownLeft, Search } from 'lucide-react';
import type { TreeNode } from '../types/tree';
import { FileTreeIcon, FolderTreeIcon } from './TreeIcons';
import { getRecentPaths } from '../lib/offline';

interface Entry {
  path: string;
  name: string;
  dir: boolean;
}

function collect(tree: TreeNode[]): Entry[] {
  const out: Entry[] = [];
  const walk = (list: TreeNode[]) => {
    for (const n of list) {
      out.push({ path: n.path, name: n.name, dir: n.type === 'dir' });
      if (n.children) walk(n.children);
    }
  };
  walk(tree);
  return out;
}

function score(entry: Entry, tokens: string[]): number {
  const path = entry.path.toLowerCase();
  const name = entry.name.toLowerCase();
  let s = 0;
  for (const t of tokens) {
    const inName = name.indexOf(t);
    const inPath = path.indexOf(t);
    if (inPath < 0) return -1;
    s += inName === 0 ? 40 : inName > 0 ? 24 : 6;
  }
  if (entry.dir) s += 4;
  return s - path.length * 0.05;
}

export function CommandPalette({
  open,
  tree,
  onClose,
  onOpen,
}: {
  open: boolean;
  tree: TreeNode[];
  onClose: () => void;
  onOpen: (path: string, dir: boolean) => void;
}) {
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const entries = useMemo(() => collect(tree), [tree]);

  const results = useMemo(() => {
    const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (tokens.length === 0) {
      const byPath = new Map(entries.map((e) => [e.path, e]));
      const recent = getRecentPaths()
        .map((p) => byPath.get(p))
        .filter((e): e is Entry => Boolean(e))
        .slice(0, 8);
      const top = entries.filter((e) => !e.path.includes('/') && e.dir);
      return [...recent, ...top.filter((t) => !recent.includes(t))];
    }
    return entries
      .map((e) => ({ e, s: score(e, tokens) }))
      .filter((r) => r.s >= 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, 40)
      .map((r) => r.e);
  }, [entries, query]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setIndex(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  useEffect(() => setIndex(0), [query]);

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>('[data-active="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [index]);

  if (!open) return null;

  const choose = (e: Entry | undefined) => {
    if (!e) return;
    onOpen(e.path, e.dir);
    onClose();
  };

  return (
    <div className="palette-overlay" role="presentation" onMouseDown={onClose}>
      <div
        className="palette"
        role="dialog"
        aria-modal="true"
        aria-label="Search files"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="palette__field">
          <Search size={17} strokeWidth={2} aria-hidden />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search notes, folders and documents…"
            aria-label="Search"
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setIndex((i) => Math.min(results.length - 1, i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setIndex((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter') {
                e.preventDefault();
                choose(results[index]);
              } else if (e.key === 'Escape') {
                onClose();
              }
            }}
          />
          <kbd className="kbd">esc</kbd>
        </div>
        <p className="palette__label">{query ? `${results.length} result${results.length === 1 ? '' : 's'}` : 'Recent & businesses'}</p>
        <ul className="palette__list" ref={listRef} role="listbox">
          {results.length === 0 && <li className="palette__empty">Nothing matches “{query}”.</li>}
          {results.map((r, i) => {
            const dir = r.path.includes('/') ? r.path.slice(0, r.path.lastIndexOf('/')) : '';
            return (
              <li key={r.path} role="option" aria-selected={i === index}>
                <button
                  type="button"
                  className="palette__item"
                  data-active={i === index}
                  onMouseMove={() => setIndex(i)}
                  onClick={() => choose(r)}
                >
                  <span className="palette__icon">
                    {r.dir ? <FolderTreeIcon name={r.name} /> : <FileTreeIcon path={r.path} />}
                  </span>
                  <span className="palette__name">{r.name.replace(/\.md$/i, '')}</span>
                  <span className="palette__path">{dir}</span>
                  {i === index && <CornerDownLeft size={14} className="palette__enter" aria-hidden />}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

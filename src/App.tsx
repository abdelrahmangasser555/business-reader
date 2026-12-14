import { useCallback, useEffect, useRef, useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import { Folder, House, Menu, Moon, PanelLeftClose, RefreshCw, Search, Settings2, Sun, Wallet } from 'lucide-react';
import { FileTree } from './components/FileTree';
import { Breadcrumbs } from './components/Breadcrumbs';
import { SettingsPanel } from './components/SettingsPanel';
import { CommandPalette } from './components/CommandPalette';
import { SkeletonRows, StatusBadge } from './components/States';
import { StackView, type PaneMeta } from './components/StackView';
import { StackChips, StackPill } from './components/StackNav';
import { PaneContent } from './components/PaneContent';
import { BUSINESS_ICONS, fileIconFor, folderIconFor } from './components/TreeIcons';
import { fetchTree } from './lib/api';
import { pathToUrl } from './lib/paths';
import { findNode, prettyName } from './lib/tree';
import { businessOf } from './lib/business';
import { relativeTime } from './lib/format';
import { useSettings } from './hooks/useSettings';
import { useStack } from './hooks/useStack';
import type { TreeNode } from './types/tree';

interface ShellProps {
  tree: TreeNode[];
  treeLoading: boolean;
  treeError: string | null;
  fetchedAt: string | null;
  refreshKey: number;
  onRefresh: () => void;
  onRetryTree: () => void;
}

function Shell({ tree, treeLoading, treeError, fetchedAt, refreshKey, onRefresh, onRetryTree }: ShellProps) {
  const stack = useStack();
  const { items, focus, hash } = stack;
  const path = items[focus] ?? '';
  const { dark, toggleDark } = useSettings();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  /** Sidebar, search and home start a fresh stack. */
  const open = useCallback(
    (p: string) => {
      setDrawerOpen(false);
      stack.root(p);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [stack.root],
  );

  const meta = useCallback(
    (p: string): PaneMeta => {
      if (!p) return { title: 'Home', icon: House };
      const name = p.split('/').pop() ?? p;
      const business = !p.includes('/') ? businessOf(p) : null;
      if (business) return { title: business.name, icon: BUSINESS_ICONS[business.id] };
      if (/^readme\.md$/i.test(name) && p.includes('/')) {
        const parent = p.split('/').slice(-2, -1)[0] ?? '';
        const pb = businessOf(parent);
        return { title: (pb ? pb.name : prettyName(parent)) + ' overview', icon: fileIconFor(p) };
      }
      const node = findNode(tree, p);
      const isDir = node ? node.type === 'dir' : !/\.[a-z0-9]{1,5}$/i.test(name);
      return isDir
        ? { title: prettyName(name), icon: folderIconFor(name) ?? Folder }
        : { title: prettyName(name), icon: fileIconFor(p) };
    },
    [tree],
  );

  const title = meta(path).title;
  useEffect(() => {
    document.title = path ? `${title} · Business Reader` : 'Business brain · Business Reader';
  }, [path, title]);

  const live = useRef({ paletteOpen, settingsOpen, drawerOpen, stack });
  live.current = { paletteOpen, settingsOpen, drawerOpen, stack };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
      const l = live.current;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      } else if (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        setPaletteOpen(true);
      } else if (e.altKey && e.key === 'ArrowLeft') {
        e.preventDefault();
        l.stack.back();
      } else if (e.altKey && e.key === 'ArrowRight') {
        e.preventDefault();
        l.stack.forward();
      } else if (e.key === 'Escape') {
        if (l.drawerOpen) setDrawerOpen(false);
        else if (!l.paletteOpen && !l.settingsOpen && !typing && !document.querySelector('.lightbox') && l.stack.items.length > 1 && l.stack.focus > 0) {
          l.stack.back();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    document.body.style.overflow = drawerOpen ? 'hidden' : '';
  }, [drawerOpen]);

  const renderPane = useCallback(
    (p: string) => (
      <PaneContent path={p} tree={tree} treeLoading={treeLoading} treeError={treeError} fetchedAt={fetchedAt} refreshKey={refreshKey} onRetryTree={onRetryTree} />
    ),
    [tree, treeLoading, treeError, fetchedAt, refreshKey, onRetryTree],
  );

  const onOpenFrom = useCallback((from: string, p: string, h?: string) => stack.push(from, p, h ?? ''), [stack.push]);
  const synced = relativeTime(fetchedAt);
  const stacked = items.length > 1;

  return (
    <div className={`shell${drawerOpen ? ' shell--drawer' : ''}`}>
      <button type="button" className="scrim" aria-label="Close library" tabIndex={drawerOpen ? 0 : -1} onClick={() => setDrawerOpen(false)} />

      <aside className="sidebar" aria-label="Library">
        <div className="sidebar__top">
          <a
            href="/"
            className="brand"
            onClick={(e) => {
              e.preventDefault();
              open('');
            }}
          >
            <span className="brand__mark" aria-hidden>
              <svg viewBox="0 0 24 24" width="16" height="16"><path d="M5 4.5h8.5a4 4 0 0 1 0 8H5zM5 12.5h9.5a3.5 3.5 0 0 1 0 7H5z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>
            </span>
            <span className="brand__name">Business<span className="brand__dim"> Reader</span></span>
          </a>
          <button type="button" className="icon-btn sidebar__close" onClick={() => setDrawerOpen(false)} aria-label="Close library">
            <PanelLeftClose size={17} strokeWidth={1.9} />
          </button>
        </div>

        <button type="button" className="search-trigger" onClick={() => setPaletteOpen(true)}>
          <Search size={15} strokeWidth={2} />
          <span>Search</span>
          <kbd className="kbd">⌘K</kbd>
        </button>

        <nav className="sidebar__nav" aria-label="Shortcuts">
          <a href="/" className={`nav-item${!path ? ' is-active' : ''}`} onClick={(e) => { e.preventDefault(); open(''); }}>
            <House size={16} strokeWidth={1.8} /> Home
          </a>
          <a href={pathToUrl('cash-flow.md')} className={`nav-item${path === 'cash-flow.md' ? ' is-active' : ''}`} onClick={(e) => { e.preventDefault(); open('cash-flow.md'); }}>
            <Wallet size={16} strokeWidth={1.8} /> Cash flow
          </a>
        </nav>

        <p className="sidebar__label">Library</p>
        <div className="sidebar__tree">
          {treeError && tree.length === 0 ? (
            <div className="sidebar__error">
              <StatusBadge tone="red">Can’t reach GitHub</StatusBadge>
              <button type="button" className="btn btn--sm" onClick={onRetryTree}>Retry</button>
            </div>
          ) : tree.length === 0 ? (
            <SkeletonRows rows={9} />
          ) : (
            <FileTree tree={tree} activePath={path} onSelectFile={open} onSelectFolder={open} />
          )}
        </div>

        <footer className="sidebar__foot">
          {treeLoading ? (
            <StatusBadge tone="yellow">Syncing</StatusBadge>
          ) : treeError ? (
            <StatusBadge tone="red" title={treeError}>Sync failed</StatusBadge>
          ) : (
            <StatusBadge tone="grey" still>{synced ? `Synced ${synced}` : 'Synced'}</StatusBadge>
          )}
          <button type="button" className="icon-btn" onClick={() => setSettingsOpen(true)} aria-label="Reading settings">
            <Settings2 size={16} strokeWidth={1.9} />
          </button>
        </footer>
      </aside>

      <div className="main">
        <header className="topbar">
          <button type="button" className="icon-btn topbar__menu" aria-label="Open library" onClick={() => setDrawerOpen(true)}>
            <Menu size={19} strokeWidth={1.9} />
          </button>
          <div className="topbar__crumbs">
            <Breadcrumbs filePath={path} onNavigate={(p) => (p ? stack.push(path, p) : open(''))} />
          </div>
          <p className="topbar__title">
            {title}
            {stacked && <span className="topbar__pos">{focus + 1}/{items.length}</span>}
          </p>
          <div className="topbar__actions">
            <StackPill index={focus} total={items.length} onBack={stack.back} onForward={stack.forward} onClose={stack.back} />
            <button type="button" className="icon-btn topbar__search" aria-label="Search" onClick={() => setPaletteOpen(true)}>
              <Search size={17} strokeWidth={1.9} />
            </button>
            <button type="button" className="icon-btn" aria-label={dark ? 'Light mode' : 'Dark mode'} title={dark ? 'Light mode' : 'Dark mode'} onClick={toggleDark}>
              {dark ? <Sun size={17} strokeWidth={1.9} /> : <Moon size={17} strokeWidth={1.9} />}
            </button>
            <button type="button" className="icon-btn" aria-label="Refresh from GitHub" title="Refresh from GitHub" disabled={treeLoading} onClick={onRefresh}>
              <RefreshCw size={16} strokeWidth={1.9} className={treeLoading ? 'spin' : undefined} />
            </button>
            <button type="button" className="icon-btn" aria-label="Reading settings" title="Reading settings" onClick={() => setSettingsOpen(true)}>
              <Settings2 size={17} strokeWidth={1.9} />
            </button>
          </div>
        </header>

        <StackChips items={items} focus={focus} meta={meta} onFocus={stack.focusAt} onBack={stack.back} />

        <main className="content">
          <StackView
            items={items}
            focus={focus}
            hash={hash}
            meta={meta}
            onFocus={stack.focusAt}
            onBack={stack.back}
            onOpen={onOpenFrom}
            onReplaceHash={stack.replaceHash}
            renderPane={renderPane}
          />
        </main>
      </div>

      <SettingsPanel open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <CommandPalette open={paletteOpen} tree={tree} onClose={() => setPaletteOpen(false)} onOpen={(p) => open(p)} />
    </div>
  );
}

export default function App() {
  const [tree, setTree] = useState<TreeNode[]>([]);
  const [treeLoading, setTreeLoading] = useState(true);
  const [treeError, setTreeError] = useState<string | null>(null);
  const [fetchedAt, setFetchedAt] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [, setTick] = useState(0);

  const loadTree = useCallback(async (force = false) => {
    setTreeLoading(true);
    setTreeError(null);
    try {
      const data = await fetchTree(force);
      setTree(data.tree);
      setFetchedAt(data.fetchedAt);
    } catch (e) {
      setTreeError(e instanceof Error ? e.message : 'Failed to load file tree');
    } finally {
      setTreeLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTree();
    const id = setInterval(() => setTick((t) => t + 1), 30_000);
    return () => clearInterval(id);
  }, [loadTree]);

  const props: ShellProps = {
    tree,
    treeLoading,
    treeError,
    fetchedAt,
    refreshKey,
    onRefresh: () => {
      setRefreshKey((k) => k + 1);
      void loadTree(true);
    },
    onRetryTree: () => void loadTree(true),
  };

  return (
    <Routes>
      <Route path="*" element={<Shell {...props} />} />
    </Routes>
  );
}

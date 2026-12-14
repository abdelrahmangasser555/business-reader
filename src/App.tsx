import { useCallback, useEffect, useMemo, useState } from 'react';
import { Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import { House, Menu, Moon, PanelLeftClose, RefreshCw, Search, Settings2, Sun, Wallet } from 'lucide-react';
import { FileTree } from './components/FileTree';
import { Breadcrumbs } from './components/Breadcrumbs';
import { SettingsPanel } from './components/SettingsPanel';
import { CommandPalette } from './components/CommandPalette';
import { ErrorState, SkeletonRows, StatusBadge } from './components/States';
import { HomeView } from './views/HomeView';
import { FolderView } from './views/FolderView';
import { FileView } from './views/FileView';
import { fetchTree } from './lib/api';
import { normalizePath, pathToUrl, urlToPath } from './lib/paths';
import { findNode, prettyName } from './lib/tree';
import { businessOf } from './lib/business';
import { relativeTime } from './lib/format';
import { useSettings } from './hooks/useSettings';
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

function useCurrentPath(): { path: string; hash: string } {
  const { '*': splat } = useParams();
  const location = useLocation();
  return {
    path: normalizePath(splat ? urlToPath(splat) : '').replace(/\/$/, ''),
    hash: location.hash.replace(/^#/, ''),
  };
}

function Shell({ tree, treeLoading, treeError, fetchedAt, refreshKey, onRefresh, onRetryTree }: ShellProps) {
  const { path, hash } = useCurrentPath();
  const navigate = useNavigate();
  const { dark, toggleDark } = useSettings();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  const node = useMemo(() => findNode(tree, path), [tree, path]);
  const last = path.split('/').pop() ?? '';
  const looksLikeFile = /\.[a-z0-9]{1,5}$/i.test(last);
  const isDir = node ? node.type === 'dir' : !looksLikeFile;
  const exists = tree.length === 0 ? null : Boolean(node);

  const open = useCallback(
    (p: string) => {
      setDrawerOpen(false);
      navigate(p ? pathToUrl(p) : '/');
    },
    [navigate],
  );

  useEffect(() => {
    if (!hash) window.scrollTo({ top: 0 });
  }, [path, hash]);

  useEffect(() => {
    const business = businessOf(path);
    const title = !path ? 'Business brain' : isDir && business && !path.includes('/') ? business.name : prettyName(last);
    document.title = `${title} · Business Reader`;
  }, [path, isDir, last]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      } else if (e.key === '/' && !typing) {
        e.preventDefault();
        setPaletteOpen(true);
      } else if (e.key === 'Escape') {
        setDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    document.body.style.overflow = drawerOpen ? 'hidden' : '';
  }, [drawerOpen]);

  const synced = relativeTime(fetchedAt);
  const mobileTitle = !path ? 'Business brain' : isDir && !path.includes('/') ? (businessOf(path)?.name ?? path) : prettyName(last);

  let content: React.ReactNode;
  if (!path) {
    content = <HomeView tree={tree} loading={treeLoading} fetchedAt={fetchedAt} refreshKey={refreshKey} onOpen={open} />;
  } else if (isDir) {
    content = node ? (
      <FolderView node={node} refreshKey={refreshKey} onOpen={open} />
    ) : treeError ? (
      <div className="view"><ErrorState message={treeError} onRetry={onRetryTree} /></div>
    ) : treeLoading ? (
      <div className="view"><SkeletonRows rows={8} /></div>
    ) : (
      <div className="view"><ErrorState message={`No folder at ${path}`} /></div>
    );
  } else {
    content = <FileView filePath={path} hash={hash} size={node?.size} refreshKey={refreshKey} exists={exists} />;
  }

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
            <Breadcrumbs filePath={path} onNavigate={open} />
          </div>
          <p className="topbar__title">{mobileTitle}</p>
          <div className="topbar__actions">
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

        <main className="content" key={path}>
          {content}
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
      <Route path="/" element={<Shell {...props} />} />
      <Route path="/read/*" element={<Shell {...props} />} />
      <Route path="*" element={<Shell {...props} />} />
    </Routes>
  );
}

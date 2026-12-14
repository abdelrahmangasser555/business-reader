import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import { FileTree } from './components/FileTree';
import { Breadcrumbs } from './components/Breadcrumbs';
import { MarkdownView } from './components/MarkdownView';
import { SettingsPanel } from './components/SettingsPanel';
import { MenuIcon, RefreshIcon, SettingsIcon } from './components/Icons';
import { fetchFile, fetchTree } from './lib/api';
import { loadOfflineFile, saveOfflineFile } from './lib/offline';
import { normalizePath, pathToUrl, urlToPath } from './lib/paths';
import type { TreeNode } from './types/tree';

function useHash(): string {
  const location = useLocation();
  return location.hash.replace(/^#/, '');
}

function ReaderPage({
  tree,
  onRefreshTree,
  treeLoading,
  treeError,
  onSelectFile,
  drawerOpen,
  setDrawerOpen,
  settingsOpen,
  setSettingsOpen,
}: {
  tree: TreeNode[];
  onRefreshTree: (force?: boolean) => void;
  treeLoading: boolean;
  treeError: string | null;
  onSelectFile: (path: string) => void;
  drawerOpen: boolean;
  setDrawerOpen: (v: boolean) => void;
  settingsOpen: boolean;
  setSettingsOpen: (v: boolean) => void;
}) {
  const { '*': splat } = useParams();
  const filePath = normalizePath(splat ? urlToPath(splat) : '');
  const hash = useHash();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [content, setContent] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [offlineNote, setOfflineNote] = useState<string | null>(null);

  const loadFile = useCallback(
    async (path: string, refresh = false) => {
      if (!path) return;
      setLoading(true);
      setError(null);
      setOfflineNote(null);
      try {
        const data = await fetchFile(path, refresh);
        setContent(data.content);
        saveOfflineFile(path, data.content);
      } catch (e) {
        const offline = loadOfflineFile(path);
        if (offline) {
          setContent(offline.content);
          setOfflineNote(`Offline copy from ${new Date(offline.savedAt).toLocaleString()}`);
        } else {
          setContent(null);
          setError(e instanceof Error ? e.message : 'Failed to load file');
        }
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (filePath) void loadFile(filePath);
    else setContent(null);
  }, [filePath, loadFile]);

  const title = useMemo(() => {
    if (!filePath) return 'Business Reader';
    const name = filePath.split('/').pop() ?? filePath;
    return name.replace(/\.md$/i, '');
  }, [filePath]);

  useEffect(() => {
    document.title = filePath ? `${title} · Business Reader` : 'Business Reader';
  }, [title, filePath]);

  return (
    <>
      <header className="app-header">
        <button
          type="button"
          className="icon-btn sidebar-toggle"
          aria-label="Open file tree"
          onClick={() => setDrawerOpen(true)}
        >
          <MenuIcon />
        </button>
        <p className="app-header__title">{title}</p>
        <button
          type="button"
          className="icon-btn"
          aria-label="Refresh from GitHub"
          disabled={treeLoading || loading}
          onClick={() => {
            onRefreshTree(true);
            if (filePath) void loadFile(filePath, true);
          }}
        >
          <RefreshIcon />
        </button>
        <button
          type="button"
          className="icon-btn"
          aria-label="Open settings"
          onClick={() => setSettingsOpen(true)}
        >
          <SettingsIcon />
        </button>
      </header>

      <div className="app-body">
        {drawerOpen && (
          <button
            type="button"
            className="drawer-backdrop"
            aria-label="Close file tree"
            onClick={() => setDrawerOpen(false)}
          />
        )}
        <aside className={`sidebar sidebar--drawer${drawerOpen ? ' open' : ''}`}>
          <div className="file-tree__header">
            <strong>Files</strong>
            {treeLoading && <span className="tree-meta">Refreshing…</span>}
          </div>
          {treeError && <div className="error-banner">{treeError}</div>}
          <FileTree
            tree={tree}
            activePath={filePath}
            search={search}
            onSearchChange={setSearch}
            onSelectFile={(path) => {
              onSelectFile(path);
              setDrawerOpen(false);
            }}
          />
        </aside>

        <main className="main-pane">
          {filePath ? (
            <>
              <Breadcrumbs
                filePath={filePath}
                onNavigate={(path) => navigate(pathToUrl(path))}
              />
              {offlineNote && <div className="offline-note">{offlineNote}</div>}
              {error && <div className="error-banner">{error}</div>}
              <div className="reader-paper">
                <div className="reader-paper__sheet">
                  {loading && !content ? (
                    <p className="empty-state">Loading…</p>
                  ) : content ? (
                    <MarkdownView content={content} filePath={filePath} hash={hash} />
                  ) : (
                    <p className="empty-state">No content</p>
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="reader-paper">
              <div className="reader-paper__sheet">
                <h1>Business Reader</h1>
                <p>
                  Open a markdown file from the <strong>Files</strong> drawer to start reading your
                  business knowledge base.
                </p>
                <p className="empty-state">
                  Content is loaded live from GitHub (<code>main</code>). Use the refresh button after
                  pushes.
                </p>
              </div>
            </div>
          )}
        </main>
      </div>

      <SettingsPanel open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </>
  );
}

export default function App() {
  const [tree, setTree] = useState<TreeNode[]>([]);
  const [treeLoading, setTreeLoading] = useState(true);
  const [treeError, setTreeError] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const navigate = useNavigate();

  const loadTree = useCallback(async (force = false) => {
    setTreeLoading(true);
    setTreeError(null);
    try {
      const data = await fetchTree(force);
      setTree(data.tree);
    } catch (e) {
      setTreeError(e instanceof Error ? e.message : 'Failed to load file tree');
    } finally {
      setTreeLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTree();
  }, [loadTree]);

  const onSelectFile = (path: string) => navigate(pathToUrl(path));

  return (
    <div className="app-shell">
      <Routes>
        <Route
          path="/"
          element={
            <ReaderPage
              tree={tree}
              onRefreshTree={loadTree}
              treeLoading={treeLoading}
              treeError={treeError}
              onSelectFile={onSelectFile}
              drawerOpen={drawerOpen}
              setDrawerOpen={setDrawerOpen}
              settingsOpen={settingsOpen}
              setSettingsOpen={setSettingsOpen}
            />
          }
        />
        <Route
          path="/read/*"
          element={
            <ReaderPage
              tree={tree}
              onRefreshTree={loadTree}
              treeLoading={treeLoading}
              treeError={treeError}
              onSelectFile={onSelectFile}
              drawerOpen={drawerOpen}
              setDrawerOpen={setDrawerOpen}
              settingsOpen={settingsOpen}
              setSettingsOpen={setSettingsOpen}
            />
          }
        />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </div>
  );
}

function NotFound() {
  return (
    <div className="reader-paper">
      <div className="reader-paper__sheet">
        <h1>Not found</h1>
        <p>
          <Link to="/">Back home</Link>
        </p>
      </div>
    </div>
  );
}
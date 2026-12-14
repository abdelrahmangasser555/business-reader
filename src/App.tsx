import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Menu, Palette, RefreshCw, Settings } from 'lucide-react';
import { FileTree } from './components/FileTree';
import { Breadcrumbs } from './components/Breadcrumbs';
import { MarkdownView } from './components/MarkdownView';
import { SettingsPanel } from './components/SettingsPanel';
import { DocumentActions, DocumentViewer } from './components/DocumentViewer';
import { fetchFile, fetchTree } from './lib/api';
import { fileKindFromPath, formatFileSize } from './lib/fileKinds';
import { loadOfflineFile, saveOfflineFile } from './lib/offline';
import { normalizePath, pathToUrl, urlToPath } from './lib/paths';
import { THEMES, type ThemeId } from './lib/settings';
import { useSettings } from './hooks/useSettings';
import type { TreeNode } from './types/tree';

function useHash(): string {
  const location = useLocation();
  return location.hash.replace(/^#/, '');
}

function findNodeSize(tree: TreeNode[], path: string): number | undefined {
  for (const node of tree) {
    if (node.type === 'file' && node.path === path) return node.size;
    if (node.children) {
      const s = findNodeSize(node.children, path);
      if (s != null) return s;
    }
  }
  return undefined;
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
  const [refreshKey, setRefreshKey] = useState(0);
  const { settings, updateSettings } = useSettings();

  const fileKind = filePath ? fileKindFromPath(filePath) : null;
  const isMarkdown = fileKind === 'markdown';

  const loadFile = useCallback(async (path: string, refresh = false) => {
    if (!path || fileKindFromPath(path) !== 'markdown') return;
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
  }, []);

  useEffect(() => {
    if (filePath && isMarkdown) void loadFile(filePath);
    else setContent(null);
  }, [filePath, isMarkdown, loadFile]);

  const title = useMemo(() => {
    if (!filePath) return 'Business Reader';
    const name = filePath.split('/').pop() ?? filePath;
    return name.replace(/\.md$/i, '').replace(/\.[^.]+$/, '');
  }, [filePath]);

  useEffect(() => {
    document.title = filePath ? `${title} · Business Reader` : 'Business Reader';
  }, [title, filePath]);

  const cycleTheme = () => {
    const idx = THEMES.findIndex((t) => t.id === settings.theme);
    const next = THEMES[(idx + 1) % THEMES.length]!.id as ThemeId;
    updateSettings({ theme: next });
  };

  const handleRefresh = () => {
    onRefreshTree(true);
    setRefreshKey((k) => k + 1);
    if (filePath && isMarkdown) void loadFile(filePath, true);
  };

  const fileSize = filePath ? findNodeSize(tree, filePath) : undefined;

  return (
    <>
      <header className="app-header">
        <div className="app-header__primary">
          <button
            type="button"
            className="icon-chip icon-chip--ghost sidebar-toggle"
            aria-label="Open file tree"
            onClick={() => setDrawerOpen(true)}
          >
            <Menu size={20} />
          </button>
          <p className="app-header__title">{title}</p>
        </div>
        <div className="app-header__actions" role="toolbar" aria-label="Reader actions">
          {filePath && !isMarkdown && (
            <DocumentActions
              filePath={filePath}
              refresh={refreshKey > 0}
              className="app-header__doc-actions"
            />
          )}
          <button
            type="button"
            className="icon-chip icon-chip--ghost"
            aria-label="Cycle theme"
            onClick={cycleTheme}
          >
            <Palette size={18} />
          </button>
          <button
            type="button"
            className="icon-chip icon-chip--ghost"
            aria-label="Refresh from GitHub"
            disabled={treeLoading || loading}
            onClick={handleRefresh}
          >
            <RefreshCw size={18} className={treeLoading || loading ? 'spin' : undefined} />
          </button>
          <button
            type="button"
            className="icon-chip icon-chip--ghost"
            aria-label="Open settings"
            onClick={() => setSettingsOpen(true)}
          >
            <Settings size={18} />
          </button>
        </div>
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
            <strong>Library</strong>
            {treeLoading && (
              <span className="status-badge status-badge--yellow">
                <span className="status-badge__dot" />
                Syncing
              </span>
            )}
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
              <div className={`reader-paper${!isMarkdown ? ' reader-paper--binary' : ''}`}>
                <div className={`reader-paper__sheet${!isMarkdown ? ' reader-paper__sheet--flush' : ''}`}>
                  {isMarkdown ? (
                    <>
                      {loading && !content ? (
                        <p className="empty-state">Loading…</p>
                      ) : content ? (
                        <MarkdownView content={content} filePath={filePath} hash={hash} />
                      ) : (
                        <p className="empty-state">No content</p>
                      )}
                    </>
                  ) : (
                    <DocumentViewer
                      filePath={filePath}
                      refresh={refreshKey > 0}
                      key={`${filePath}-${refreshKey}`}
                    />
                  )}
                  {!isMarkdown && fileSize != null && formatFileSize(fileSize) && (
                    <p className="doc-size-footer">{formatFileSize(fileSize)}</p>
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="reader-paper">
              <div className="reader-paper__sheet reader-paper__sheet--welcome">
                <h1>Business Reader</h1>
                <p>
                  Open a document from the <strong>Library</strong> sidebar — markdown notes, PDFs,
                  images, and office files from your business repo.
                </p>
                <p className="empty-state">
                  Content syncs from GitHub (<code>main</code>) with a short cache. Tap refresh after
                  new uploads.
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
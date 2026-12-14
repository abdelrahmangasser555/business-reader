import { lazy, Suspense, useEffect, useState } from 'react';
import { ChevronRight, FolderOpen } from 'lucide-react';
import type { TreeNode } from '../types/tree';
import { BUSINESSES, KEY_NOTES, type BusinessId } from '../lib/business';
import { prettyName, statsFor } from '../lib/tree';
import { plural, relativeTime } from '../lib/format';
import { formatFileSize } from '../lib/fileKinds';
import { pathToUrl } from '../lib/paths';
import { fetchFile } from '../lib/api';
import { useActivity } from '../hooks/useActivity';
import { BUSINESS_ICONS, FileTreeIcon, FolderTreeIcon, folderIconFor } from '../components/TreeIcons';
import { EmptyState, SkeletonLines } from '../components/States';

const MarkdownView = lazy(() => import('../components/MarkdownView').then((m) => ({ default: m.MarkdownView })));

export function FolderView({
  node,
  refreshKey,
  onOpen,
}: {
  node: TreeNode;
  refreshKey: number;
  onOpen: (path: string) => void;
}) {
  const isBusiness = !node.path.includes('/') && node.path in BUSINESSES;
  const business = isBusiness ? BUSINESSES[node.path as BusinessId] : null;
  const Icon = business ? BUSINESS_ICONS[business.id] : (folderIconFor(node.name) ?? FolderOpen);
  const children = node.children ?? [];
  const dirs = children.filter((c) => c.type === 'dir');
  const files = children.filter((c) => c.type === 'file');
  const keyNotes = KEY_NOTES.map((k) => files.find((f) => f.name === k)).filter((f): f is TreeNode => Boolean(f));
  const s = statsFor(children);
  const activity = useActivity([node.path], refreshKey);
  const updated = relativeTime(activity[node.path]?.date);

  const readme = files.find((f) => f.name.toLowerCase() === 'readme.md');
  const [readmeText, setReadmeText] = useState<string | null>(null);
  const [readmeLoading, setReadmeLoading] = useState(false);
  useEffect(() => {
    setReadmeText(null);
    if (!readme) return;
    let cancelled = false;
    setReadmeLoading(true);
    fetchFile(readme.path, refreshKey > 0)
      .then((d) => !cancelled && setReadmeText(d.content))
      .catch(() => undefined)
      .finally(() => !cancelled && setReadmeLoading(false));
    return () => {
      cancelled = true;
    };
  }, [readme?.path, refreshKey]);

  const go = (path: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    onOpen(path);
  };

  return (
    <div className="view folder">
      <header className="folder__hero">
        <span className="folder__icon">
          <Icon size={22} strokeWidth={1.6} />
        </span>
        <div className="folder__heading">
          <h1 className="folder__title">{business ? business.name : prettyName(node.name)}</h1>
          <p className="folder__sub">
            {business ? business.tagline : node.path}
          </p>
          <p className="folder__meta">
            <span>{plural(s.notes, 'note')}</span>
            {s.documents > 0 && <span>{plural(s.documents, 'document')}</span>}
            {dirs.length > 0 && <span>{plural(dirs.length, 'folder')}</span>}
            {updated && <span>Updated {updated}</span>}
          </p>
        </div>
      </header>

      {keyNotes.length > 0 && (
        <div className="chip-row chip-row--scroll folder__keys" role="list">
          {keyNotes.map((f) => (
            <a key={f.path} role="listitem" className="chip chip--lg" href={pathToUrl(f.path)} onClick={go(f.path)}>
              <FileTreeIcon path={f.path} size={14} />
              {prettyName(f.name)}
            </a>
          ))}
        </div>
      )}

      {dirs.length > 0 && (
        <section className="section">
          <h2 className="section__title">Folders</h2>
          <ul className="list list--grid">
            {dirs.map((d) => {
              const ds = statsFor(d.children);
              return (
                <li key={d.path}>
                  <a href={pathToUrl(d.path)} className="list-row" onClick={go(d.path)}>
                    <span className="list-row__icon"><FolderTreeIcon name={d.name} /></span>
                    <span className="list-row__name">{prettyName(d.name)}</span>
                    <span className="list-row__meta">{ds.files}</span>
                    <ChevronRight size={14} strokeWidth={2} className="list-row__chev" aria-hidden />
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {files.length > 0 && (
        <section className="section">
          <h2 className="section__title">Files</h2>
          <ul className="list">
            {files.map((f) => (
              <li key={f.path}>
                <a href={pathToUrl(f.path)} className="list-row" onClick={go(f.path)}>
                  <span className="list-row__icon"><FileTreeIcon path={f.path} /></span>
                  <span className="list-row__name" title={f.name}>{/\.md$/i.test(f.name) ? prettyName(f.name) : f.name}</span>
                  <span className="list-row__meta">{formatFileSize(f.size)}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {children.length === 0 && <EmptyState title="This folder is empty" />}

      {readme && (
        <section className="section folder__readme">
          <h2 className="section__title">Overview</h2>
          <div className="sheet sheet--inline">
            {readmeText ? (
              <Suspense fallback={<SkeletonLines lines={6} />}><MarkdownView content={readmeText} filePath={readme.path} /></Suspense>
            ) : readmeLoading ? (
              <SkeletonLines lines={6} />
            ) : null}
          </div>
        </section>
      )}
    </div>
  );
}

import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { FileQuestion } from 'lucide-react';
import { fetchFile } from '../lib/api';
import { fileKindFromPath } from '../lib/fileKinds';
import { loadOfflineFile, saveOfflineFile, touchRecentPath } from '../lib/offline';
import { relativeTime } from '../lib/format';
import { useActivity } from '../hooks/useActivity';
import { FileHeader } from '../components/FileHeader';
import { DocumentViewer } from '../components/DocumentViewer';
import { Toc } from '../components/Toc';
import { EmptyState, ErrorState, SkeletonLines } from '../components/States';

const MarkdownView = lazy(() => import('../components/MarkdownView').then((m) => ({ default: m.MarkdownView })));

export function FileView({
  filePath,
  hash,
  size,
  refreshKey,
  exists,
}: {
  filePath: string;
  hash: string;
  size?: number;
  refreshKey: number;
  exists: boolean | null;
}) {
  const kind = fileKindFromPath(filePath);
  const isMarkdown = kind === 'markdown';
  const [content, setContent] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [offlineNote, setOfflineNote] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const activity = useActivity([filePath], refreshKey);

  const load = useCallback(async (path: string, refresh: boolean) => {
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
        setOfflineNote(`Saved ${relativeTime(offline.savedAt) ?? ''}`);
      } else {
        setContent(null);
        setError(e instanceof Error ? e.message : 'Failed to load file');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isMarkdown) {
      touchRecentPath(filePath);
      return;
    }
    setContent(null);
    void load(filePath, refreshKey > 0 || retry > 0);
  }, [filePath, isMarkdown, load, refreshKey, retry]);

  if (exists === false) {
    return (
      <div className="view">
        <EmptyState icon={<FileQuestion size={24} strokeWidth={1.6} />} title="File not found">
          <code>{filePath}</code> isn’t in the library. It may have been moved or renamed.
        </EmptyState>
      </div>
    );
  }

  const header = (
    <FileHeader filePath={filePath} size={size} activity={activity[filePath]} offlineNote={offlineNote} showTitle={!isMarkdown} />
  );

  if (!isMarkdown) {
    return (
      <div className={`view file file--${kind}`}>
        <div className="file__head-wrap">{header}</div>
        <DocumentViewer
          key={`${filePath}-${refreshKey}-${retry}`}
          filePath={filePath}
          refresh={refreshKey > 0}
          size={size}
          onRetry={() => setRetry((r) => r + 1)}
        />
      </div>
    );
  }

  return (
    <div className="view file file--markdown">
      <div className="reading">
        <div className="reading__main">
          <div className="sheet">
            {header}
            {content && <Toc contentKey={`${filePath}:${content.length}`} variant="inline" />}
            {error ? (
              <ErrorState message={error} onRetry={() => setRetry((r) => r + 1)} />
            ) : content == null || (loading && !content) ? (
              <SkeletonLines lines={10} />
            ) : (
              <Suspense fallback={<SkeletonLines lines={10} />}><MarkdownView content={content} filePath={filePath} hash={hash} /></Suspense>
            )}
          </div>
        </div>
        <aside className="reading__rail">{content && <Toc contentKey={`${filePath}:${content.length}`} />}</aside>
      </div>
    </div>
  );
}

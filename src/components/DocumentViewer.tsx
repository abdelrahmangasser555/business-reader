import { lazy, Suspense } from 'react';
import { Download, ExternalLink, FileArchive, FileSpreadsheet, FileText, File as FileIcon } from 'lucide-react';
import { rawFileUrl } from '../lib/rawUrl';
import { fileKindFromPath, formatFileSize, type FileKind } from '../lib/fileKinds';
import { EmptyState } from './States';

const PdfViewer = lazy(() => import('./PdfViewer').then((m) => ({ default: m.PdfViewer })));

interface DocumentViewerProps {
  filePath: string;
  refresh?: boolean;
  size?: number;
  onRetry?: () => void;
}

function kindIcon(kind: FileKind) {
  const p = { size: 26, strokeWidth: 1.5 };
  switch (kind) {
    case 'spreadsheet':
      return <FileSpreadsheet {...p} />;
    case 'document':
      return <FileText {...p} />;
    case 'archive':
      return <FileArchive {...p} />;
    default:
      return <FileIcon {...p} />;
  }
}

export function DocumentViewer({ filePath, refresh, size, onRetry }: DocumentViewerProps) {
  const kind = fileKindFromPath(filePath);
  const url = rawFileUrl(filePath, { refresh });
  const name = filePath.split('/').pop() ?? filePath;
  const ext = name.split('.').pop()?.toUpperCase() ?? '';

  if (kind === 'image') {
    return (
      <div className="image-view">
        <img src={url} alt={name} className="image-view__img" />
      </div>
    );
  }

  if (kind === 'pdf') {
    return (
      <Suspense
        fallback={
          <div className="pdf">
            <div className="pdf__desk">
              <div className="pdf__page pdf__page--skeleton" style={{ width: 'min(880px, 100% - 32px)', aspectRatio: '1 / 1.414' }} />
            </div>
          </div>
        }
      >
        <PdfViewer url={url} onRetry={onRetry} />
      </Suspense>
    );
  }

  return (
    <div className="binary-view">
      <EmptyState
        icon={kindIcon(kind)}
        title={`${ext} file${size ? ` · ${formatFileSize(size)}` : ''}`}
        action={
          <div className="btn-row">
            <a className="btn btn--primary" href={rawFileUrl(filePath, { refresh, download: true })} download>
              <Download size={15} strokeWidth={2} /> Download
            </a>
            <a className="btn" href={url} target="_blank" rel="noopener noreferrer">
              <ExternalLink size={15} strokeWidth={2} /> Open
            </a>
          </div>
        }
      >
        This file type can’t be previewed here. Download it or open it in a new tab.
      </EmptyState>
    </div>
  );
}

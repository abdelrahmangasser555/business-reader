import { lazy, Suspense } from 'react';
import {
  Download,
  ExternalLink,
  File,
  FileArchive,
  FileSpreadsheet,
  FileText,
} from 'lucide-react';
import { rawFileUrl } from '../lib/rawUrl';
import { fileKindFromPath, type FileKind } from '../lib/fileKinds';

const PdfViewer = lazy(() =>
  import('./PdfViewer').then((m) => ({ default: m.PdfViewer })),
);

interface DocumentViewerProps {
  filePath: string;
  refresh?: boolean;
}

function kindIcon(kind: FileKind) {
  switch (kind) {
    case 'spreadsheet':
      return <FileSpreadsheet size={40} strokeWidth={1.5} />;
    case 'document':
      return <FileText size={40} strokeWidth={1.5} />;
    case 'archive':
      return <FileArchive size={40} strokeWidth={1.5} />;
    default:
      return <File size={40} strokeWidth={1.5} />;
  }
}

export function DocumentActions({
  filePath,
  refresh,
  className,
}: {
  filePath: string;
  refresh?: boolean;
  className?: string;
}) {
  const openUrl = rawFileUrl(filePath, { refresh });
  const downloadUrl = rawFileUrl(filePath, { refresh, download: true });

  return (
    <div className={className ?? 'doc-actions'} role="group" aria-label="Document actions">
      <a className="icon-chip" href={downloadUrl} download>
        <Download size={18} />
        <span className="icon-chip__label">Download</span>
      </a>
      <a className="icon-chip" href={openUrl} target="_blank" rel="noopener noreferrer">
        <ExternalLink size={18} />
        <span className="icon-chip__label">Open</span>
      </a>
    </div>
  );
}

export function DocumentViewer({ filePath, refresh }: DocumentViewerProps) {
  const kind = fileKindFromPath(filePath);
  const url = rawFileUrl(filePath, { refresh });
  const name = filePath.split('/').pop() ?? filePath;

  if (kind === 'image') {
    return (
      <div className="binary-view binary-view--image">
        <DocumentActions filePath={filePath} refresh={refresh} />
        <img src={url} alt={name} className="binary-view__image" loading="lazy" />
      </div>
    );
  }

  if (kind === 'pdf') {
    return (
      <div className="binary-view binary-view--pdf">
        <DocumentActions filePath={filePath} refresh={refresh} />
        <Suspense fallback={<p className="empty-state">Loading PDF viewer…</p>}>
          <PdfViewer url={url} />
        </Suspense>
      </div>
    );
  }

  return (
    <div className="binary-view binary-view--card">
      <div className="file-card">
        <div className="file-card__icon" aria-hidden>
          {kindIcon(kind)}
        </div>
        <div className="file-card__body">
          <h2 className="file-card__title">{name}</h2>
          <p className="file-card__meta">{kind.replace(/^\w/, (c) => c.toUpperCase())} file</p>
        </div>
        <DocumentActions filePath={filePath} refresh={refresh} className="file-card__actions" />
      </div>
    </div>
  );
}

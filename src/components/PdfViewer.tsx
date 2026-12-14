import { useState } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from 'lucide-react';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
).toString();

interface PdfViewerProps {
  url: string;
}

export function PdfViewer({ url }: PdfViewerProps) {
  const [numPages, setNumPages] = useState<number>(0);
  const [page, setPage] = useState(1);
  const [scale, setScale] = useState(1);
  const [loadError, setLoadError] = useState<string | null>(null);

  return (
    <div className="pdf-viewer">
      <div className="pdf-viewer__toolbar" role="toolbar" aria-label="PDF controls">
        <button
          type="button"
          className="icon-chip"
          disabled={page <= 1}
          onClick={() => setPage((p) => Math.max(1, p - 1))}
          aria-label="Previous page"
        >
          <ChevronLeft size={18} />
        </button>
        <span className="pdf-viewer__page-info">
          {page} / {numPages || '—'}
        </span>
        <button
          type="button"
          className="icon-chip"
          disabled={page >= numPages}
          onClick={() => setPage((p) => Math.min(numPages, p + 1))}
          aria-label="Next page"
        >
          <ChevronRight size={18} />
        </button>
        <span className="pdf-viewer__spacer" />
        <button
          type="button"
          className="icon-chip"
          onClick={() => setScale((s) => Math.max(0.6, s - 0.15))}
          aria-label="Zoom out"
        >
          <ZoomOut size={18} />
        </button>
        <button
          type="button"
          className="icon-chip"
          onClick={() => setScale((s) => Math.min(2.2, s + 0.15))}
          aria-label="Zoom in"
        >
          <ZoomIn size={18} />
        </button>
      </div>

      {loadError ? (
        <p className="empty-state">{loadError}</p>
      ) : (
        <div className="pdf-viewer__canvas-wrap">
          <Document
            file={url}
            loading={<p className="empty-state">Loading PDF…</p>}
            onLoadSuccess={({ numPages: n }) => {
              setNumPages(n);
              setLoadError(null);
            }}
            onLoadError={(e) => setLoadError(e.message)}
          >
            <Page
              pageNumber={page}
              scale={scale}
              width={undefined}
              renderTextLayer
              renderAnnotationLayer
            />
          </Document>
        </div>
      )}
    </div>
  );
}
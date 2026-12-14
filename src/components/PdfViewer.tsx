import { useCallback, useEffect, useRef, useState } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import { ChevronLeft, ChevronRight, Minus, MoveHorizontal, Plus } from 'lucide-react';
import 'react-pdf/dist/Page/TextLayer.css';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import { ErrorState } from './States';

pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();

const ZOOMS = [0.5, 0.67, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3];
const MAX_FIT_WIDTH = 880;

interface PdfViewerProps {
  url: string;
  onRetry?: () => void;
}

export function PdfViewer({ url, onRetry }: PdfViewerProps) {
  const [numPages, setNumPages] = useState(0);
  const [page, setPage] = useState(1);
  const [pageInput, setPageInput] = useState('1');
  const [zoom, setZoom] = useState(1);
  const [width, setWidth] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const deskRef = useRef<HTMLDivElement>(null);
  const pageRefs = useRef<(HTMLDivElement | null)[]>([]);

  // Fit-to-width: measure the desk and size pages to it (zoom multiplies the fitted width).
  useEffect(() => {
    const el = deskRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const pad = window.innerWidth < 640 ? 16 : 56;
      setWidth(Math.max(240, Math.min(MAX_FIT_WIDTH, Math.floor((entry?.contentRect.width ?? 0) - pad))));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Track the page in view.
  useEffect(() => {
    if (!numPages) return;
    const io = new IntersectionObserver(
      (entries) => {
        const best = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        const n = Number((best?.target as HTMLElement | undefined)?.dataset.page);
        if (n) setPage(n);
      },
      { threshold: [0.25, 0.5, 0.75] },
    );
    pageRefs.current.forEach((p) => p && io.observe(p));
    return () => io.disconnect();
  }, [numPages, zoom, width]);

  useEffect(() => setPageInput(String(page)), [page]);

  const goTo = useCallback(
    (n: number) => {
      const target = Math.min(Math.max(1, n), numPages || 1);
      pageRefs.current[target - 1]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setPage(target);
    },
    [numPages],
  );

  const zoomStep = (dir: 1 | -1) => {
    setZoom((z) => {
      const i = ZOOMS.findIndex((v) => v >= z - 0.001);
      const next = ZOOMS[Math.min(ZOOMS.length - 1, Math.max(0, (i < 0 ? ZOOMS.length - 1 : i) + dir))];
      return next ?? z;
    });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      if ((e.metaKey || e.ctrlKey) && (e.key === '=' || e.key === '+')) {
        e.preventDefault();
        zoomStep(1);
      } else if ((e.metaKey || e.ctrlKey) && e.key === '-') {
        e.preventDefault();
        zoomStep(-1);
      } else if ((e.metaKey || e.ctrlKey) && e.key === '0') {
        e.preventDefault();
        setZoom(1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (loadError) {
    return (
      <div className="pdf">
        <ErrorState message={loadError} onRetry={onRetry} />
      </div>
    );
  }

  const pageWidth = width ? Math.round(width * zoom) : undefined;
  const fitted = Math.abs(zoom - 1) < 0.001;

  return (
    <div className="pdf">
      <div className="pdf__desk" ref={deskRef}>
        <Document
          file={url}
          loading={<PdfSkeleton width={width} />}
          error={<span />}
          onLoadSuccess={({ numPages: n }) => {
            setNumPages(n);
            setLoadError(null);
          }}
          onLoadError={(e) => setLoadError(e.message || 'The PDF could not be opened.')}
          className="pdf__document"
        >
          {pageWidth &&
            Array.from({ length: numPages }, (_, i) => (
              <div
                key={i}
                className="pdf__page"
                data-page={i + 1}
                ref={(el) => {
                  pageRefs.current[i] = el;
                }}
                style={{ width: pageWidth }}
              >
                <Page
                  pageNumber={i + 1}
                  width={pageWidth}
                  renderTextLayer
                  renderAnnotationLayer
                  loading={<div className="pdf__page-loading" style={{ width: pageWidth, height: pageWidth * 1.414 }} />}
                />
                {numPages > 1 && <span className="pdf__page-num">{i + 1}</span>}
              </div>
            ))}
        </Document>
      </div>

      <div className="pdf__toolbar" role="toolbar" aria-label="PDF controls">
        <button type="button" className="pdf__btn" onClick={() => goTo(page - 1)} disabled={page <= 1} aria-label="Previous page">
          <ChevronLeft size={17} strokeWidth={2} />
        </button>
        <label className="pdf__pages">
          <span className="sr-only">Page</span>
          <input
            value={pageInput}
            inputMode="numeric"
            onChange={(e) => setPageInput(e.target.value.replace(/\D/g, ''))}
            onBlur={() => goTo(Number(pageInput) || page)}
            onKeyDown={(e) => e.key === 'Enter' && goTo(Number(pageInput) || page)}
            aria-label="Current page"
            style={{ width: `${Math.max(1, String(numPages || 1).length) + 1.2}ch` }}
          />
          <span className="pdf__of">/ {numPages || '–'}</span>
        </label>
        <button type="button" className="pdf__btn" onClick={() => goTo(page + 1)} disabled={!numPages || page >= numPages} aria-label="Next page">
          <ChevronRight size={17} strokeWidth={2} />
        </button>
        <span className="pdf__divider" aria-hidden />
        <button type="button" className="pdf__btn" onClick={() => zoomStep(-1)} disabled={zoom <= ZOOMS[0]!} aria-label="Zoom out">
          <Minus size={16} strokeWidth={2} />
        </button>
        <button type="button" className="pdf__zoom" onClick={() => setZoom(1)} aria-label="Reset zoom" title="Reset zoom">
          {Math.round(zoom * 100)}%
        </button>
        <button type="button" className="pdf__btn" onClick={() => zoomStep(1)} disabled={zoom >= ZOOMS[ZOOMS.length - 1]!} aria-label="Zoom in">
          <Plus size={16} strokeWidth={2} />
        </button>
        <span className="pdf__divider" aria-hidden />
        <button
          type="button"
          className="pdf__btn"
          aria-pressed={fitted}
          onClick={() => setZoom(1)}
          aria-label="Fit to width"
          title="Fit to width"
        >
          <MoveHorizontal size={16} strokeWidth={2} />
        </button>
      </div>
    </div>
  );
}

function PdfSkeleton({ width }: { width: number }) {
  const w = width || 600;
  return (
    <div className="pdf__page pdf__page--skeleton" style={{ width: w, height: Math.round(w * 1.414) }} aria-label="Loading PDF">
      <div className="skeleton">
        <div className="skeleton__bar skeleton__bar--title" style={{ width: '38%' }} />
        {[88, 72, 94, 60, 80, 90, 52].map((v, i) => (
          <div key={i} className="skeleton__bar" style={{ width: `${v}%` }} />
        ))}
      </div>
    </div>
  );
}

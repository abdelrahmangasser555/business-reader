import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Maximize2, Minus, Plus, RotateCcw, X } from 'lucide-react';
import { useSettings } from '../hooks/useSettings';

type MermaidApi = typeof import('mermaid')['default'];
let mermaidPromise: Promise<MermaidApi> | null = null;
const loadMermaid = () => (mermaidPromise ??= import('mermaid').then((m) => m.default));

const SKETCH_FONT = "'Shantell Sans', 'Patrick Hand', 'Architects Daughter', 'Caveat', cursive";
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 2.5;
const ZOOM_STEP = 0.25;

let renderQueue: Promise<unknown> = Promise.resolve();

/**
 * Mermaid sizes every node box and subgraph title from the label width it measures
 * while rendering. "document.fonts.ready" can resolve before a web font that nothing
 * on the page uses yet has even started downloading, so Mermaid would measure the
 * fallback font and the boxes would end up too narrow once the sketch font swaps in
 * (labels then get clipped). Explicitly load the sketch fonts first so the measured
 * font is the font that is painted. Shared by every diagram on the page.
 */
let sketchFontsPromise: Promise<void> | null = null;
function ensureSketchFonts(): Promise<void> {
  if (sketchFontsPromise) return sketchFontsPromise;
  sketchFontsPromise = (async () => {
    if (typeof document === 'undefined' || !document.fonts?.load) return;
    const sample = 'Office Wi-Fi / LAN & Remote Users · Control Plane + Workers (3-Node etcd Quorum)';
    const specs = [
      '400 14px "Shantell Sans"',
      '500 14px "Shantell Sans"',
      '600 14px "Shantell Sans"',
      '400 16px "Shantell Sans"',
      '400 14px "Patrick Hand"',
      '400 14px "Architects Daughter"',
      '500 14px "Caveat"',
    ];
    try {
      await Promise.all(specs.map((spec) => document.fonts.load(spec, sample).catch(() => undefined)));
      await document.fonts.ready;
    } catch {
      // Font loading API unavailable or blocked: render with whatever font is active.
    }
  })();
  return sketchFontsPromise;
}

function clampZoom(z: number): number {
  return Math.round(Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z)) * 100) / 100;
}

function getExcalidrawThemeVars(dark: boolean): Record<string, string> {
  if (dark) {
    return {
      fontSize: '14px',
      fontFamily: SKETCH_FONT,
      background: 'transparent',
      primaryColor: '#1e2c3a',
      primaryTextColor: '#e9ecef',
      primaryBorderColor: '#cbd5e1',
      secondaryColor: '#1b2e24',
      secondaryTextColor: '#e9ecef',
      secondaryBorderColor: '#94a3b8',
      tertiaryColor: '#2e2a1b',
      tertiaryTextColor: '#e9ecef',
      tertiaryBorderColor: '#cbd5e1',
      lineColor: '#cbd5e1',
      textColor: '#e9ecef',
      mainBkg: '#1e2c3a',
      nodeBorder: '#cbd5e1',
      clusterBkg: 'rgba(30, 41, 59, 0.38)',
      clusterBorder: '#64748b',
      edgeLabelBackground: '#151820',
      noteBkgColor: '#2e2a1b',
      noteBorderColor: '#eab308',
      noteTextColor: '#e9ecef',
      actorBkg: '#27223a',
      actorBorder: '#cbd5e1',
      actorTextColor: '#e9ecef',
      signalColor: '#cbd5e1',
      signalTextColor: '#e9ecef',
    };
  }
  return {
    fontSize: '14px',
    fontFamily: SKETCH_FONT,
    background: 'transparent',
    primaryColor: '#e7f5ff',
    primaryTextColor: '#1e1e1e',
    primaryBorderColor: '#1e1e1e',
    secondaryColor: '#ebfbee',
    secondaryTextColor: '#1e1e1e',
    secondaryBorderColor: '#1e1e1e',
    tertiaryColor: '#fff9db',
    tertiaryTextColor: '#1e1e1e',
    tertiaryBorderColor: '#1e1e1e',
    lineColor: '#2f3437',
    textColor: '#1e1e1e',
    mainBkg: '#e7f5ff',
    nodeBorder: '#1e1e1e',
    clusterBkg: 'rgba(248, 249, 250, 0.6)',
    clusterBorder: '#868e96',
    edgeLabelBackground: '#fdfcfa',
    noteBkgColor: '#fff9db',
    noteBorderColor: '#e0a800',
    noteTextColor: '#1e1e1e',
    actorBkg: '#f3f0ff',
    actorBorder: '#1e1e1e',
    actorTextColor: '#1e1e1e',
    signalColor: '#1e1e1e',
    signalTextColor: '#1e1e1e',
  };
}

export function MermaidBlock({ code }: { code: string }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const scrollerRef = useRef<HTMLDivElement>(null);
  const svgWrapRef = useRef<HTMLDivElement>(null);
  const [svg, setSvg] = useState<string | null>(null);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);

  // Fullscreen modal state (pan + zoom)
  const [expanded, setExpanded] = useState(false);
  const [modalZoom, setModalZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  const { settings, dark } = useSettings();

  useEffect(() => {
    let cancelled = false;
    const job = renderQueue.then(async () => {
      try {
        const mermaid = await loadMermaid();
        await ensureSketchFonts();
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          look: 'handDrawn',
          handDrawnSeed: 42,
          theme: 'base',
          darkMode: dark,
          fontFamily: SKETCH_FONT,
          flowchart: {
            curve: 'basis',
            padding: 20,
            nodeSpacing: 42,
            rankSpacing: 50,
            htmlLabels: true,
            useMaxWidth: false,
            wrappingWidth: 280,
          },
          sequence: {
            useMaxWidth: false,
          },
          themeVariables: getExcalidrawThemeVars(dark),
        });
        const out = await mermaid.render(`mmd-${id}-${Date.now()}`, code);
        if (!cancelled) {
          setSvg(out.svg);
          setErrorMsg(null);
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Unable to render diagram');
        }
      }
    });
    renderQueue = job.catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [code, id, settings.theme, dark]);

  // Extract natural dimensions from rendered SVG and apply clean responsive sizing
  useEffect(() => {
    const el = svgWrapRef.current?.querySelector('svg');
    if (!el) return;
    const vb = el.getAttribute('viewBox')?.trim().split(/\s+/).map(Number);
    const w = vb && vb.length === 4 && vb[2] ? vb[2] : el.getBoundingClientRect().width;
    const h = vb && vb.length === 4 && vb[3] ? vb[3] : el.getBoundingClientRect().height;
    if (w > 0 && h > 0) {
      setNaturalSize({ w, h });
    }
  }, [svg]);

  // Apply zoom and overflow fade state on inline scroller
  useEffect(() => {
    const el = svgWrapRef.current?.querySelector('svg');
    const scroller = scrollerRef.current;
    if (!el || !scroller) return;

    const available = Math.max(240, scroller.clientWidth - 24);
    const natW = naturalSize?.w ?? 0;

    if (natW > 0) {
      // At 100% zoom, fit the entire sketch cleanly into the container on desktop; allow gentle scroll on narrow mobile screens.
      const minMobileFloor = available < 480 ? Math.min(natW, 560) : available;
      const baseWidth = Math.min(natW, Math.max(available, minMobileFloor));
      const targetWidth = Math.round(baseWidth * zoom);
      el.style.width = `${targetWidth}px`;
      el.style.maxWidth = 'none';
      el.style.height = 'auto';
    }

    const update = () => {
      scroller.dataset.overflow = String(scroller.scrollWidth > scroller.clientWidth + 2);
      scroller.dataset.end = String(scroller.scrollLeft + scroller.clientWidth >= scroller.scrollWidth - 4);
    };
    update();
    scroller.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update, { passive: true });
    return () => {
      scroller.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [svg, zoom, naturalSize]);

  // Keyboard shortcuts for fullscreen modal
  useEffect(() => {
    if (!expanded) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpanded(false);
      else if (e.key === '+' || e.key === '=') setModalZoom((z) => clampZoom(z + ZOOM_STEP));
      else if (e.key === '-') setModalZoom((z) => clampZoom(z - ZOOM_STEP));
      else if (e.key === '0') {
        setModalZoom(1);
        setPan({ x: 0, y: 0 });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [expanded]);

  const openModal = useCallback(() => {
    setModalZoom(1);
    setPan({ x: 0, y: 0 });
    setExpanded(true);
  }, []);

  const handleDownloadSvg = useCallback(() => {
    if (!svg) return;
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sketch-${id}.svg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }, [svg, id]);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { startX: e.clientX, startY: e.clientY, origX: pan.x, origY: pan.y };
    setDragging(true);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    setPan({
      x: dragRef.current.origX + (e.clientX - dragRef.current.startX),
      y: dragRef.current.origY + (e.clientY - dragRef.current.startY),
    });
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    e.currentTarget.releasePointerCapture(e.pointerId);
    dragRef.current = null;
    setDragging(false);
  };

  const onModalWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const delta = e.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP;
      setModalZoom((z) => clampZoom(z + delta));
    }
  };

  if (errorMsg) {
    return (
      <div className="diagram diagram--error">
        <div className="diagram__error-banner">Sketch syntax fallback</div>
        <pre className="code-block__pre">
          <code>{code}</code>
        </pre>
      </div>
    );
  }

  return (
    <figure className="diagram diagram--sketch">
      <div className="diagram__scroll" ref={scrollerRef}>
        {svg ? (
          <div className="diagram__svg" ref={svgWrapRef} dangerouslySetInnerHTML={{ __html: svg }} />
        ) : (
          <div className="diagram__loading" aria-label="Rendering sketch" />
        )}
      </div>

      {svg && (
        <div className="diagram__toolbar" role="toolbar" aria-label="Sketch controls">
          <button
            type="button"
            className="diagram__tool-btn"
            onClick={() => setZoom((z) => clampZoom(z - ZOOM_STEP))}
            disabled={zoom <= MIN_ZOOM}
            aria-label="Zoom out"
            title="Zoom out"
          >
            <Minus size={13} strokeWidth={2.2} />
          </button>
          <button
            type="button"
            className="diagram__tool-zoom"
            onClick={() => setZoom(1)}
            aria-label="Reset zoom"
            title="Reset zoom"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            className="diagram__tool-btn"
            onClick={() => setZoom((z) => clampZoom(z + ZOOM_STEP))}
            disabled={zoom >= MAX_ZOOM}
            aria-label="Zoom in"
            title="Zoom in"
          >
            <Plus size={13} strokeWidth={2.2} />
          </button>
          <span className="diagram__tool-sep" aria-hidden="true" />
          <button
            type="button"
            className="diagram__tool-btn"
            onClick={handleDownloadSvg}
            aria-label="Download SVG"
            title="Download SVG"
          >
            <Download size={13} strokeWidth={2} />
          </button>
          <button
            type="button"
            className="diagram__tool-btn"
            onClick={openModal}
            aria-label="Expand sketch"
            title="Expand sketch"
          >
            <Maximize2 size={13} strokeWidth={2} />
          </button>
        </div>
      )}

      {expanded &&
        svg &&
        createPortal(
          <div
            className="lightbox lightbox--sketch"
            role="dialog"
            aria-modal="true"
            aria-label="Expanded sketch"
            onClick={() => setExpanded(false)}
          >
            <div className="lightbox__bar" onClick={(e) => e.stopPropagation()}>
              <div className="diagram__toolbar diagram__toolbar--visible" role="toolbar" aria-label="Fullscreen sketch controls">
                <button
                  type="button"
                  className="diagram__tool-btn"
                  onClick={() => setModalZoom((z) => clampZoom(z - ZOOM_STEP))}
                  disabled={modalZoom <= MIN_ZOOM}
                  aria-label="Zoom out"
                  title="Zoom out (-)"
                >
                  <Minus size={14} strokeWidth={2.2} />
                </button>
                <button
                  type="button"
                  className="diagram__tool-zoom"
                  onClick={() => {
                    setModalZoom(1);
                    setPan({ x: 0, y: 0 });
                  }}
                  aria-label="Reset view"
                  title="Reset view (0)"
                >
                  {Math.round(modalZoom * 100)}%
                </button>
                <button
                  type="button"
                  className="diagram__tool-btn"
                  onClick={() => setModalZoom((z) => clampZoom(z + ZOOM_STEP))}
                  disabled={modalZoom >= MAX_ZOOM}
                  aria-label="Zoom in"
                  title="Zoom in (+)"
                >
                  <Plus size={14} strokeWidth={2.2} />
                </button>
                <button
                  type="button"
                  className="diagram__tool-btn"
                  onClick={() => {
                    setModalZoom(1);
                    setPan({ x: 0, y: 0 });
                  }}
                  aria-label="Reset pan and zoom"
                  title="Reset pan & zoom"
                >
                  <RotateCcw size={13} strokeWidth={2} />
                </button>
                <span className="diagram__tool-sep" aria-hidden="true" />
                <button
                  type="button"
                  className="diagram__tool-btn"
                  onClick={handleDownloadSvg}
                  aria-label="Download SVG"
                  title="Download SVG"
                >
                  <Download size={14} strokeWidth={2} />
                </button>
                <button
                  type="button"
                  className="diagram__tool-btn"
                  onClick={() => setExpanded(false)}
                  aria-label="Close"
                  title="Close (Esc)"
                >
                  <X size={15} strokeWidth={2.2} />
                </button>
              </div>
            </div>
            <div
              className={`lightbox__canvas ${dragging ? 'is-dragging' : ''}`}
              onClick={(e) => e.stopPropagation()}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              onWheel={onModalWheel}
            >
              <div
                className="lightbox__stage diagram__svg"
                style={{
                  transform: `translate(${pan.x}px, ${pan.y}px) scale(${modalZoom})`,
                }}
                dangerouslySetInnerHTML={{ __html: svg }}
              />
            </div>
          </div>,
          document.body,
        )}
    </figure>
  );
}

import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Maximize2, X } from 'lucide-react';
import { useSettings } from '../hooks/useSettings';

type MermaidApi = typeof import('mermaid')['default'];
let mermaidPromise: Promise<MermaidApi> | null = null;
const loadMermaid = () => (mermaidPromise ??= import('mermaid').then((m) => m.default));

function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

let renderQueue: Promise<unknown> = Promise.resolve();

export function MermaidBlock({ code }: { code: string }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const ref = useRef<HTMLDivElement>(null);
  const [svg, setSvg] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const { settings, dark } = useSettings();

  useEffect(() => {
    let cancelled = false;
    const job = renderQueue.then(async () => {
      try {
        const mermaid = await loadMermaid();
        const ink = cssVar('--ink');
        const ink2 = cssVar('--ink-2');
        const line = cssVar('--line-2');
        const raised = cssVar('--bg-raised');
        const sheet = cssVar('--bg-sheet');
        const hand = document.documentElement.dataset.hand === 'true';
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          theme: 'base',
          darkMode: dark,
          fontFamily: hand ? cssVar('--font-heading') : cssVar('--font-ui'),
          flowchart: { curve: 'basis', padding: 14, htmlLabels: true },
          themeVariables: {
            fontSize: hand ? '18px' : '14px',
            background: 'transparent',
            primaryColor: raised,
            primaryTextColor: ink,
            primaryBorderColor: ink2,
            secondaryColor: sheet,
            tertiaryColor: sheet,
            lineColor: ink2,
            textColor: ink,
            mainBkg: raised,
            nodeBorder: ink2,
            clusterBkg: 'transparent',
            clusterBorder: line,
            edgeLabelBackground: sheet,
            noteBkgColor: raised,
            noteBorderColor: line,
            actorBkg: raised,
            actorBorder: ink2,
            actorTextColor: ink,
            signalColor: ink2,
            signalTextColor: ink,
          },
        });
        const out = await mermaid.render(`mmd-${id}-${Date.now()}`, code);
        if (!cancelled) {
          setSvg(out.svg);
          setError(false);
        }
      } catch {
        if (!cancelled) setError(true);
      }
    });
    renderQueue = job.catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [code, id, settings.theme, settings.useHeadingFont, settings.headingFont, dark]);

  useEffect(() => {
    if (!expanded) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setExpanded(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [expanded]);

  useEffect(() => {
    // Keep diagrams legible on small screens: scroll horizontally instead of shrinking text.
    const el = ref.current?.querySelector('svg');
    if (!el) return;
    const natural = Number(el.getAttribute('viewBox')?.split(/\s+/)[2] ?? 0);
    const available = el.parentElement?.parentElement?.clientWidth ?? 0;
    // Never shrink a diagram below ~75% of its natural size; scroll instead.
    if (natural && available) el.style.minWidth = `${Math.round(Math.min(natural, Math.max(available, natural * 0.75)))}px`;
    const scroller = el.parentElement?.parentElement;
    if (!scroller) return;
    const update = () => {
      scroller.dataset.overflow = String(scroller.scrollWidth > scroller.clientWidth + 2);
      scroller.dataset.end = String(scroller.scrollLeft + scroller.clientWidth >= scroller.scrollWidth - 4);
    };
    update();
    scroller.addEventListener('scroll', update, { passive: true });
    return () => scroller.removeEventListener('scroll', update);
  }, [svg]);

  if (error) {
    return (
      <pre className="code-block__pre">
        <code>{code}</code>
      </pre>
    );
  }

  return (
    <figure className="diagram">
      <div className="diagram__scroll">
        {svg ? (
          <div className="diagram__svg" ref={ref} dangerouslySetInnerHTML={{ __html: svg }} />
        ) : (
          <div className="diagram__loading" aria-label="Rendering diagram" />
        )}
      </div>
      {svg && (
        <button type="button" className="diagram__expand icon-btn icon-btn--sm" onClick={() => setExpanded(true)} aria-label="Expand diagram">
          <Maximize2 size={14} strokeWidth={2} />
        </button>
      )}
      {expanded && svg && createPortal(

        <div className="lightbox" role="dialog" aria-modal="true" aria-label="Diagram" onClick={() => setExpanded(false)}>
          <button type="button" className="lightbox__close icon-btn" aria-label="Close" onClick={() => setExpanded(false)}>
            <X size={18} />
          </button>
          <div className="lightbox__body diagram__svg" onClick={(e) => e.stopPropagation()} dangerouslySetInnerHTML={{ __html: svg }} />
        </div>,
        document.body,
      )}
    </figure>
  );
}

import mermaid from 'mermaid';
import { useEffect, useId, useRef, useState } from 'react';

let mermaidInitialized = false;

function initMermaid() {
  if (mermaidInitialized) return;
  const themeId = document.documentElement.dataset.theme ?? '';
  const dark =
    themeId.includes('dark') || themeId === 'high-contrast' || themeId === 'sketch-dark';
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: 'strict',
    theme: dark ? 'dark' : 'neutral',
  });
  mermaidInitialized = true;
}

export function MermaidBlock({ code }: { code: string }) {
  const id = useId().replace(/:/g, '');
  const ref = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    initMermaid();
    let cancelled = false;
    (async () => {
      try {
        const { svg } = await mermaid.render(`mmd-${id}`, code);
        if (!cancelled && ref.current) {
          ref.current.innerHTML = svg;
          setError(null);
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Mermaid render failed');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [code, id]);

  if (error) {
    return (
      <pre>
        <code>{code}</code>
      </pre>
    );
  }

  return <div className="mermaid-wrap" ref={ref} />;
}
import { useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { PaneMeta } from './StackView';

/** Desktop: compact position pill with back / forward in the top bar. */
export function StackPill({
  index,
  total,
  onBack,
  onForward,
  onClose,
}: {
  index: number;
  total: number;
  onBack: () => void;
  onForward: () => void;
  onClose: () => void;
}) {
  if (total < 2) return null;
  return (
    <div className="stackpill" role="group" aria-label="Page stack">
      <button type="button" className="stackpill__btn" onClick={onBack} disabled={index === 0} aria-label="Previous page (Alt+←)" title="Previous page (Alt+←)">
        <ChevronLeft size={15} strokeWidth={2.1} />
      </button>
      <span className="stackpill__pos" aria-live="polite">
        <strong>{index + 1}</strong> / {total}
      </span>
      <button type="button" className="stackpill__btn" onClick={onForward} disabled={index >= total - 1} aria-label="Next page (Alt+→)" title="Next page (Alt+→)">
        <ChevronRight size={15} strokeWidth={2.1} />
      </button>
      <button type="button" className="stackpill__btn stackpill__btn--close" onClick={onClose} aria-label="Close this page (Esc)" title="Close this page (Esc)">
        <X size={14} strokeWidth={2.1} />
      </button>
    </div>
  );
}

/** Mobile: horizontally scrollable chips, one per page in the stack. */
export function StackChips({
  items,
  focus,
  meta,
  onFocus,
  onBack,
}: {
  items: string[];
  focus: number;
  meta: (path: string) => PaneMeta;
  onFocus: (i: number) => void;
  onBack: () => void;
}) {
  const rowRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    rowRef.current?.querySelector<HTMLElement>('[aria-current="page"]')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }, [focus, items.length]);
  if (items.length < 2) return null;
  return (
    <div className="stackchips" role="navigation" aria-label="Page stack">
      <button type="button" className="stackchips__back" onClick={onBack} aria-label="Back">
        <ChevronLeft size={17} strokeWidth={2.1} />
      </button>
      <div className="stackchips__row" ref={rowRef}>
        {items.map((p, i) => {
          const m = meta(p);
          const Icon = m.icon;
          return (
            <button
              key={p}
              type="button"
              className="stackchip"
              aria-current={i === focus ? 'page' : undefined}
              onClick={() => onFocus(i)}
            >
              <Icon size={13} strokeWidth={2} />
              <span>{m.title}</span>
            </button>
          );
        })}
      </div>
      <span className="stackchips__pos">
        {focus + 1}/{items.length}
      </span>
    </div>
  );
}

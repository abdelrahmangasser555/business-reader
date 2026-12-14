import type { ReactNode } from 'react';
import { CircleAlert, RefreshCw } from 'lucide-react';

export type BadgeTone = 'red' | 'yellow' | 'grey';

/** Borderless, transparent status badge with a dot. Blinks unless still. */
export function StatusBadge({
  tone,
  children,
  still,
  title,
}: {
  tone: BadgeTone;
  children: ReactNode;
  still?: boolean;
  title?: string;
}) {
  return (
    <span className={`status-badge status-badge--${tone}${still ? ' status-badge--still' : ''}`} title={title}>
      <span className="status-badge__dot" aria-hidden />
      {children}
    </span>
  );
}

export function SkeletonLines({ lines = 8, title = true }: { lines?: number; title?: boolean }) {
  const widths = [92, 100, 86, 97, 64, 100, 90, 78, 95, 58, 88, 72];
  return (
    <div className="skeleton" aria-busy="true" aria-label="Loading">
      {title && <div className="skeleton__bar skeleton__bar--title" />}
      {Array.from({ length: lines }, (_, i) => (
        <div
          key={i}
          className={`skeleton__bar${i === 4 ? ' skeleton__bar--gap' : ''}`}
          style={{ width: `${widths[i % widths.length]}%` }}
        />
      ))}
    </div>
  );
}

export function SkeletonRows({ rows = 7 }: { rows?: number }) {
  return (
    <div className="skeleton skeleton--rows" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skeleton__row">
          <span className="skeleton__icon" />
          <span className="skeleton__bar" style={{ width: `${45 + ((i * 37) % 45)}%` }} />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  children,
  action,
}: {
  icon?: ReactNode;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="state">
      {icon && <div className="state__icon">{icon}</div>}
      <p className="state__title">{title}</p>
      {children && <p className="state__body">{children}</p>}
      {action && <div className="state__action">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <EmptyState
      icon={<CircleAlert size={22} strokeWidth={1.75} />}
      title="Couldn’t load this"
      action={
        onRetry && (
          <button type="button" className="btn" onClick={onRetry}>
            <RefreshCw size={15} strokeWidth={2} /> Try again
          </button>
        )
      }
    >
      {message}
    </EmptyState>
  );
}

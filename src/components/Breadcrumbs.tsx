import { Fragment } from 'react';
import { ChevronRight, House } from 'lucide-react';
import { breadcrumbParts, pathToUrl } from '../lib/paths';
import { businessOf } from '../lib/business';

interface BreadcrumbsProps {
  filePath: string;
  onNavigate: (path: string) => void;
}

export function Breadcrumbs({ filePath, onNavigate }: BreadcrumbsProps) {
  const parts = filePath ? breadcrumbParts(filePath) : [];
  const business = businessOf(filePath);

  return (
    <nav className="crumbs" aria-label="Breadcrumb">
      <a
        href="/"
        className="crumbs__home"
        aria-label="Home"
        onClick={(e) => {
          e.preventDefault();
          onNavigate('');
        }}
      >
        <House size={14} strokeWidth={2} />
      </a>
      {parts.map((part, i) => {
        const last = i === parts.length - 1;
        const label = i === 0 && business ? business.name : part.label.replace(/\.md$/i, '');
        return (
          <Fragment key={part.path}>
            <ChevronRight size={12} strokeWidth={2} className="crumbs__sep" aria-hidden />
            {last ? (
              <span className="crumbs__current" aria-current="page" title={part.label}>
                {label}
              </span>
            ) : (
              <a
                href={pathToUrl(part.path)}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(part.path);
                }}
              >
                {label}
              </a>
            )}
          </Fragment>
        );
      })}
    </nav>
  );
}

import { breadcrumbParts, pathToUrl } from '../lib/paths';

interface BreadcrumbsProps {
  filePath: string;
  onNavigate: (path: string) => void;
}

export function Breadcrumbs({ filePath, onNavigate }: BreadcrumbsProps) {
  const parts = breadcrumbParts(filePath);

  return (
    <nav className="breadcrumbs breadcrumbs--sticky" aria-label="Breadcrumb">
      {parts.map((part, i) => (
        <span key={part.path} className="breadcrumbs__group">
          {i > 0 && <span className="breadcrumbs__sep">/</span>}
          <a
            href={pathToUrl(part.path)}
            onClick={(e) => {
              e.preventDefault();
              onNavigate(part.path);
            }}
          >
            {part.label}
          </a>
        </span>
      ))}
    </nav>
  );
}
import { useState } from 'react';
import { Check, Download, ExternalLink, Link2 } from 'lucide-react';
import { rawFileUrl } from '../lib/rawUrl';
import { fileKindFromPath, formatFileSize } from '../lib/fileKinds';
import { absoluteTime, relativeTime } from '../lib/format';
import { prettyName } from '../lib/tree';
import { businessOf } from '../lib/business';
import { BUSINESS_ICONS, fileIconFor } from './TreeIcons';
import type { ActivityEntry } from '../lib/api';
import { StatusBadge } from './States';

interface FileHeaderProps {
  filePath: string;
  size?: number;
  activity?: ActivityEntry | null;
  offlineNote?: string | null;
  showTitle: boolean;
}

export function FileHeader({ filePath, size, activity, offlineNote, showTitle }: FileHeaderProps) {
  const [copied, setCopied] = useState(false);
  const kind = fileKindFromPath(filePath);
  const name = filePath.split('/').pop() ?? filePath;
  const business = businessOf(filePath);
  const BizIcon = business ? BUSINESS_ICONS[business.id] : null;
  const KindIcon = fileIconFor(filePath);
  const ext = name.includes('.') ? name.split('.').pop()!.toUpperCase() : '';
  const updated = relativeTime(activity?.date);
  const sizeLabel = formatFileSize(size);

  const copyLink = () => {
    void navigator.clipboard?.writeText(window.location.href.split('#')[0]!).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  return (
    <header className={`file-header${showTitle ? '' : ' file-header--compact'}`}>
      <div className="file-header__eyebrow">
        {business && BizIcon ? (
          <span className="eyebrow-chip">
            <BizIcon size={13} strokeWidth={2} /> {business.name}
          </span>
        ) : (
          <span className="eyebrow-chip">Business brain</span>
        )}
        <span className="file-header__dot" aria-hidden>·</span>
        <span className="file-header__kind">
          <KindIcon size={13} strokeWidth={2} /> {kind === 'markdown' ? 'Note' : ext}
        </span>
      </div>

      {showTitle && <h1 className="file-header__title">{prettyName(name)}</h1>}

      <p className="file-header__path" title={filePath}>{filePath}</p>

      <div className="file-header__row">
        <p className="file-header__meta">
          {sizeLabel && <span>{sizeLabel}</span>}
          {updated && (
            <span title={`${absoluteTime(activity?.date)}${activity?.message ? ` — ${activity.message}` : ''}`}>
              Updated {updated}
            </span>
          )}
          {offlineNote && (
            <StatusBadge tone="grey" title={offlineNote}>
              Offline copy
            </StatusBadge>
          )}
        </p>
        <div className="chip-row" role="toolbar" aria-label="File actions">
          <button type="button" className="chip" onClick={copyLink}>
            {copied ? <Check size={14} strokeWidth={2.25} /> : <Link2 size={14} strokeWidth={2} />}
            <span>{copied ? 'Copied' : 'Copy link'}</span>
          </button>
          <a className="chip" href={rawFileUrl(filePath)} target="_blank" rel="noopener noreferrer">
            <ExternalLink size={14} strokeWidth={2} />
            <span>{kind === 'markdown' ? 'Raw' : 'Open'}</span>
          </a>
          <a className="chip" href={rawFileUrl(filePath, { download: true })} download={name}>
            <Download size={14} strokeWidth={2} />
            <span>Download</span>
          </a>
        </div>
      </div>
    </header>
  );
}

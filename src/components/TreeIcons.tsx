import {
  Briefcase,
  ChevronRight,
  Code2,
  File,
  FileImage,
  FileSpreadsheet,
  FileText,
  Folder,
  FolderOpen,
  GraduationCap,
  Map,
  Rocket,
} from 'lucide-react';
import { businessFolderId, fileKindFromPath } from '../lib/fileKinds';

export function FolderTreeIcon({ name, open }: { name: string; open: boolean }) {
  const business = businessFolderId(name);
  const size = 16;
  const stroke = 1.85;
  if (business === 'tailoredtech') return <Briefcase size={size} strokeWidth={stroke} />;
  if (business === 'alrehla') return <Map size={size} strokeWidth={stroke} />;
  if (business === 'devtok') return <Code2 size={size} strokeWidth={stroke} />;
  if (business === 'coach') return <GraduationCap size={size} strokeWidth={stroke} />;
  if (business === 'devspace') return <Rocket size={size} strokeWidth={stroke} />;
  return open ? (
    <FolderOpen size={size} strokeWidth={stroke} />
  ) : (
    <Folder size={size} strokeWidth={stroke} />
  );
}

export function FileTreeIcon({ path }: { path: string }) {
  const kind = fileKindFromPath(path);
  const size = 16;
  const stroke = 1.85;
  switch (kind) {
    case 'markdown':
      return <FileText size={size} strokeWidth={stroke} />;
    case 'pdf':
    case 'document':
      return <File size={size} strokeWidth={stroke} />;
    case 'image':
      return <FileImage size={size} strokeWidth={stroke} />;
    case 'spreadsheet':
      return <FileSpreadsheet size={size} strokeWidth={stroke} />;
    default:
      return <File size={size} strokeWidth={stroke} />;
  }
}

export function TreeChevron({ open }: { open: boolean }) {
  return (
    <ChevronRight
      size={14}
      strokeWidth={2}
      className={`tree-chevron${open ? ' tree-chevron--open' : ''}`}
      aria-hidden
    />
  );
}
import {
  BookOpen,
  Briefcase,
  CalendarDays,
  ChevronRight,
  CodeXml,
  Compass,
  Dumbbell,
  File,
  FileArchive,
  FileImage,
  FileSignature,
  FileSpreadsheet,
  FileStack,
  FileText,
  Flag,
  Folder,
  FolderKanban,
  FolderOpen,
  Handshake,
  Laptop,
  Library,
  MessagesSquare,
  Paperclip,
  Receipt,
  TrendingUp,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { fileKindFromPath } from '../lib/fileKinds';
import type { BusinessId } from '../lib/business';

const STROKE = 1.75;

export const BUSINESS_ICONS: Record<BusinessId, LucideIcon> = {
  tailoredtech: Briefcase,
  alrehla: Compass,
  devtok: CodeXml,
  coach: Dumbbell,
  devspace: Laptop,
};

const FOLDER_KEYWORDS: [RegExp, LucideIcon][] = [
  [/daily|notes|journal/, CalendarDays],
  [/financ|cash|money|revenue|expense/, Wallet],
  [/invoice|receipt|billing/, Receipt],
  [/contract|amendment|agreement|legal/, FileSignature],
  [/document|docs/, FileStack],
  [/client|customer|user|stakeholder|people|team/, Users],
  [/meeting|minutes/, MessagesSquare],
  [/milestone|roadmap|keynote/, Flag],
  [/project|module/, FolderKanban],
  [/resource|reference|library/, Library],
  [/partner|deal/, Handshake],
  [/market|projection|growth/, TrendingUp],
  [/^files?$|attachment|assets/, Paperclip],
  [/guide|manual|playbook/, BookOpen],
];

export function folderIconFor(name: string): LucideIcon | null {
  const lower = name.toLowerCase();
  if (lower in BUSINESS_ICONS) return BUSINESS_ICONS[lower as BusinessId];
  for (const [re, icon] of FOLDER_KEYWORDS) if (re.test(lower)) return icon;
  return null;
}

export function FolderTreeIcon({ name, open, size = 16 }: { name: string; open?: boolean; size?: number }) {
  const Icon = folderIconFor(name) ?? (open ? FolderOpen : Folder);
  return <Icon size={size} strokeWidth={STROKE} aria-hidden />;
}

export function fileIconFor(path: string): LucideIcon {
  switch (fileKindFromPath(path)) {
    case 'markdown':
      return FileText;
    case 'image':
      return FileImage;
    case 'spreadsheet':
      return FileSpreadsheet;
    case 'archive':
      return FileArchive;
    case 'pdf':
      return Receipt;
    default:
      return File;
  }
}

export function FileTreeIcon({ path, size = 16 }: { path: string; size?: number }) {
  const kind = fileKindFromPath(path);
  const Icon = kind === 'pdf' ? File : fileIconFor(path);
  return <Icon size={size} strokeWidth={STROKE} aria-hidden />;
}

export function TreeChevron({ open }: { open: boolean }) {
  return (
    <ChevronRight
      size={13}
      strokeWidth={2.25}
      className={`tree-chevron${open ? ' tree-chevron--open' : ''}`}
      aria-hidden
    />
  );
}

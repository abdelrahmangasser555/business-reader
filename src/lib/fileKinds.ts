export type FileKind = 'markdown' | 'pdf' | 'image' | 'spreadsheet' | 'document' | 'archive' | 'other';

export function fileKindFromPath(path: string): FileKind {
  const ext = path.split('.').pop()?.toLowerCase() ?? '';
  if (ext === 'md') return 'markdown';
  if (ext === 'pdf') return 'pdf';
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'].includes(ext)) return 'image';
  if (['xls', 'xlsx', 'csv'].includes(ext)) return 'spreadsheet';
  if (['doc', 'docx', 'ppt', 'pptx', 'txt', 'rtf'].includes(ext)) return 'document';
  if (['zip', 'rar', '7z'].includes(ext)) return 'archive';
  return 'other';
}

export function isInlineViewableKind(kind: FileKind): boolean {
  return kind === 'markdown' || kind === 'pdf' || kind === 'image';
}

export function formatFileSize(bytes?: number): string | null {
  if (bytes == null || bytes <= 0) return null;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10_240 ? 1 : 0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const FOLDER_ICON_KEYS = ['tailoredtech', 'alrehla', 'devtok', 'coach', 'devspace'] as const;
export type BusinessFolderId = (typeof FOLDER_ICON_KEYS)[number];

export function businessFolderId(name: string): BusinessFolderId | null {
  const lower = name.toLowerCase();
  return FOLDER_ICON_KEYS.includes(lower as BusinessFolderId) ? (lower as BusinessFolderId) : null;
}
const RECENT_KEY = 'business-reader-recent-files';
const OFFLINE_PREFIX = 'business-reader-offline:';
const MAX_RECENT = 40;

export interface OfflineFile {
  path: string;
  content: string;
  savedAt: string;
}

export function getRecentPaths(): string[] {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]') as string[];
  } catch {
    return [];
  }
}

export function touchRecentPath(path: string): void {
  const list = getRecentPaths().filter((p) => p !== path);
  list.unshift(path);
  localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, MAX_RECENT)));
}

export function saveOfflineFile(path: string, content: string): void {
  const entry: OfflineFile = { path, content, savedAt: new Date().toISOString() };
  localStorage.setItem(`${OFFLINE_PREFIX}${path}`, JSON.stringify(entry));
  touchRecentPath(path);
}

export function loadOfflineFile(path: string): OfflineFile | null {
  try {
    const raw = localStorage.getItem(`${OFFLINE_PREFIX}${path}`);
    if (!raw) return null;
    return JSON.parse(raw) as OfflineFile;
  } catch {
    return null;
  }
}
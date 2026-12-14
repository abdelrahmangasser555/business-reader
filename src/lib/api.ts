import type { TreeNode } from '../types/tree';

export interface TreeResponse {
  tree: TreeNode[];
  paths: string[];
  fetchedAt: string;
}

export interface FileResponse {
  path: string;
  content: string;
  fetchedAt: string;
}

export interface ActivityEntry {
  path: string;
  date: string | null;
  message?: string;
  author?: string;
}

async function errorFrom(res: Response, label: string): Promise<Error> {
  const err = (await res.json().catch(() => ({}))) as { error?: string };
  return new Error(err.error ?? `${label} failed (${res.status})`);
}

export async function fetchTree(refresh = false): Promise<TreeResponse> {
  const res = await fetch(`/api/tree${refresh ? '?refresh=1' : ''}`);
  if (!res.ok) throw await errorFrom(res, 'Tree request');
  return res.json();
}

export async function fetchFile(path: string, refresh = false): Promise<FileResponse> {
  const params = new URLSearchParams({ path });
  if (refresh) params.set('refresh', '1');
  const res = await fetch(`/api/file?${params}`);
  if (!res.ok) throw await errorFrom(res, 'File request');
  return res.json();
}

/** Latest commit per path. '' (or '.') is the whole repo. Never throws: returns [] on failure. */
export async function fetchActivity(paths: string[], refresh = false): Promise<ActivityEntry[]> {
  try {
    const params = new URLSearchParams({ paths: paths.map((p) => p || '.').join(',') });
    if (refresh) params.set('refresh', '1');
    const res = await fetch(`/api/activity?${params}`);
    if (!res.ok) return [];
    const data = (await res.json()) as { entries: ActivityEntry[] };
    return data.entries ?? [];
  } catch {
    return [];
  }
}

export function rawContentUrl(path: string, refresh = false): string {
  const params = new URLSearchParams({ path });
  if (refresh) params.set('refresh', '1');
  return `/api/raw?${params}`;
}

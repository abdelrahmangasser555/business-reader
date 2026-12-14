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

export async function fetchTree(refresh = false): Promise<TreeResponse> {
  const url = `/api/tree${refresh ? '?refresh=1' : ''}`;
  const res = await fetch(url);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? `Tree request failed (${res.status})`);
  }
  return res.json();
}

export async function fetchFile(path: string, refresh = false): Promise<FileResponse> {
  const params = new URLSearchParams({ path });
  if (refresh) params.set('refresh', '1');
  const res = await fetch(`/api/file?${params}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? `File request failed (${res.status})`);
  }
  return res.json();
}

export function rawContentUrl(path: string, refresh = false): string {
  const params = new URLSearchParams({ path });
  if (refresh) params.set('refresh', '1');
  return `/api/raw?${params}`;
}
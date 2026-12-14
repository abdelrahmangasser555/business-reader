export function rawFileUrl(path: string, opts?: { refresh?: boolean; download?: boolean }): string {
  const params = new URLSearchParams({ path });
  if (opts?.refresh) params.set('refresh', '1');
  if (opts?.download) params.set('download', '1');
  return `/api/raw?${params}`;
}

export function rawFileOpenUrl(path: string): string {
  return rawFileUrl(path);
}
/** Normalize and validate a repo-relative path (no traversal, no absolute paths). */
export function assertSafeRepoPath(filePath: string): string {
  const normalized = filePath.replace(/^\/+/, '').replace(/\\/g, '/').trim();
  if (!normalized) {
    throw new Error('Path is required');
  }
  if (normalized.includes('\0')) {
    throw new Error('Invalid path');
  }
  for (const segment of normalized.split('/')) {
    if (segment === '..') {
      throw new Error('Invalid path');
    }
  }
  return normalized;
}
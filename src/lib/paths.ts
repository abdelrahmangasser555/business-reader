/** Resolve a relative repo href from the current file path (markdown, PDFs, images, etc.). */
export function resolveMarkdownHref(
  currentFilePath: string,
  href: string,
): { path: string; hash: string } | null {
  return resolveRelativeRepoHref(currentFilePath, href);
}

export function resolveRelativeRepoHref(
  currentFilePath: string,
  href: string,
): { path: string; hash: string } | null {
  const trimmed = href.trim();
  if (!trimmed || trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('mailto:')) {
    return null;
  }

  const hashIdx = trimmed.indexOf('#');
  const pathPart = hashIdx >= 0 ? trimmed.slice(0, hashIdx) : trimmed;
  const hash = hashIdx >= 0 ? trimmed.slice(hashIdx + 1) : '';

  if (!pathPart && hash) {
    return { path: normalizePath(currentFilePath), hash };
  }

  if (!pathPart) {
    return null;
  }

  const dir = currentFilePath.includes('/')
    ? currentFilePath.slice(0, currentFilePath.lastIndexOf('/'))
    : '';

  const segments = [...(dir ? dir.split('/') : []), ...pathPart.split('/')];
  const resolved: string[] = [];
  for (const seg of segments) {
    if (seg === '' || seg === '.') continue;
    if (seg === '..') {
      resolved.pop();
      continue;
    }
    resolved.push(seg);
  }

  return { path: resolved.join('/'), hash: pathPart.toLowerCase().endsWith('.md') ? hash : '' };
}

export function isReadableFilePath(path: string): boolean {
  const lower = path.toLowerCase();
  return /\.(md|pdf|png|jpe?g|gif|webp|svg|docx?|xlsx?|pptx?|csv|txt|zip)$/i.test(lower);
}

export function normalizePath(path: string): string {
  return path.replace(/^\/+/, '').replace(/\\/g, '/');
}

export function pathToUrl(path: string): string {
  const normalized = normalizePath(path);
  const encoded = normalized.split('/').map(encodeURIComponent).join('/');
  return `/read/${encoded}`;
}

export function urlToPath(readParam: string): string {
  return decodeURIComponent(readParam);
}

export function breadcrumbParts(filePath: string): { label: string; path: string }[] {
  const parts = normalizePath(filePath).split('/');
  return parts.map((_, i) => {
    const segmentPath = parts.slice(0, i + 1).join('/');
    return { label: parts[i], path: segmentPath };
  });
}

/** GitHub-style heading slug (approximate). */
export function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .replace(/<[^>]+>/g, '')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
}
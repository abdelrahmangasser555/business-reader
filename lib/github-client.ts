import { cacheGet, cacheSet, cacheDeletePrefix, cacheDelete } from './cache.ts';
import { getGithubConfig, githubHeaders, type EnvRecord } from './github-config.ts';
import { assertSafeRepoPath } from './path-security.ts';
import { contentTypeForPath, isMarkdownPath, shouldIncludeInTree } from './mime.ts';

export interface TreeNode {
  name: string;
  path: string;
  type: 'file' | 'dir';
  size?: number;
  children?: TreeNode[];
}

export interface FlatTreeItem {
  path: string;
  type: 'blob' | 'tree';
  size?: number;
}

async function githubFetch(path: string, token?: string): Promise<Response> {
  const res = await fetch(`https://api.github.com${path}`, {
    headers: githubHeaders(token),
  });
  return res;
}

async function resolveBranchSha(
  owner: string,
  repo: string,
  branch: string,
  token?: string,
): Promise<string> {
  const cacheKey = `branch:${owner}/${repo}/${branch}`;
  const cached = cacheGet<string>(cacheKey);
  if (cached) return cached;

  const res = await githubFetch(`/repos/${owner}/${repo}/branches/${encodeURIComponent(branch)}`, token);
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`GitHub branch lookup failed (${res.status}): ${body}`);
  }
  const data = (await res.json()) as { commit: { sha: string } };
  cacheSet(cacheKey, data.commit.sha);
  return data.commit.sha;
}

const ONE_MB = 1_000_000;

export async function fetchRepositoryTree(
  forceRefresh = false,
  env: EnvRecord = typeof process !== 'undefined' ? process.env : {},
): Promise<{ tree: TreeNode[]; paths: string[]; fetchedAt: string }> {
  const { owner, repo, branch, token } = getGithubConfig(env);
  const cacheKey = `tree:v2:${owner}/${repo}/${branch}`;

  if (forceRefresh) {
    cacheDeletePrefix(`tree:v2:${owner}/${repo}/${branch}`);
    cacheDeletePrefix(`tree:${owner}/${repo}/${branch}`);
    cacheDeletePrefix(`branch:${owner}/${repo}/${branch}`);
  }

  const cached = cacheGet<{ tree: TreeNode[]; paths: string[] }>(cacheKey);
  if (cached) {
    return { ...cached, fetchedAt: new Date().toISOString() };
  }

  const sha = await resolveBranchSha(owner, repo, branch, token);
  const res = await githubFetch(
    `/repos/${owner}/${repo}/git/trees/${sha}?recursive=1`,
    token,
  );
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`GitHub tree fetch failed (${res.status}): ${body}`);
  }

  const data = (await res.json()) as {
    tree: { path: string; type: string; mode: string; size?: number }[];
    truncated: boolean;
  };

  if (data.truncated) {
    throw new Error('Repository tree was truncated; reduce repo size or use subtree fetching.');
  }

  type BlobMeta = { path: string; size?: number };
  const blobs: BlobMeta[] = data.tree
    .filter((item) => item.type === 'blob' && shouldIncludeInTree(item.path))
    .map((item) => ({ path: item.path, size: item.size }))
    .sort((a, b) => a.path.localeCompare(b.path));

  const paths = blobs.map((b) => b.path);
  const tree = buildTreeFromBlobs(blobs);
  const payload = { tree, paths };
  cacheSet(cacheKey, payload);
  return { ...payload, fetchedAt: new Date().toISOString() };
}

/** @deprecated alias */
export const fetchMarkdownTree = fetchRepositoryTree;

export function buildTreeFromBlobs(blobs: { path: string; size?: number }[]): TreeNode[] {
  const root: TreeNode[] = [];

  for (const { path: filePath, size } of blobs) {
    const parts = filePath.split('/');
    const fileName = parts.pop()!;
    let level = root;
    let currentPath = '';

    for (const part of parts) {
      currentPath = currentPath ? `${currentPath}/${part}` : part;
      let dir = level.find((n) => n.type === 'dir' && n.name === part);
      if (!dir) {
        dir = { name: part, path: currentPath, type: 'dir', children: [] };
        level.push(dir);
      }
      level = dir.children!;
    }

    level.push({
      name: fileName,
      path: filePath,
      type: 'file',
      size,
    });
  }

  return sortNodes(root);
}

export function buildTreeFromPaths(paths: string[]): TreeNode[] {
  return buildTreeFromBlobs(paths.map((path) => ({ path })));
}

function sortNodes(nodes: TreeNode[]): TreeNode[] {
  return nodes
    .map((n) => (n.children ? { ...n, children: sortNodes(n.children) } : n))
    .sort((a, b) => {
      if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
}

export async function fetchMarkdownFile(
  filePath: string,
  forceRefresh = false,
  env: EnvRecord = typeof process !== 'undefined' ? process.env : {},
): Promise<{ path: string; content: string; sha?: string; fetchedAt: string }> {
  const normalized = assertSafeRepoPath(filePath);
  if (!isMarkdownPath(normalized)) {
    throw new Error('Only markdown files can be fetched as JSON text');
  }

  const { owner, repo, branch, token } = getGithubConfig(env);
  const cacheKey = `file:${owner}/${repo}/${branch}:${normalized}`;

  if (forceRefresh) cacheDelete(cacheKey);

  const cached = cacheGet<{ content: string; sha?: string }>(cacheKey);
  if (cached) {
    return {
      path: normalized,
      content: cached.content,
      sha: cached.sha,
      fetchedAt: new Date().toISOString(),
    };
  }

  const content = await fetchTextViaContentsApi(owner, repo, branch, normalized, token);
  cacheSet(cacheKey, { content });
  return {
    path: normalized,
    content,
    fetchedAt: new Date().toISOString(),
  };
}

async function fetchTextViaContentsApi(
  owner: string,
  repo: string,
  branch: string,
  path: string,
  token?: string,
): Promise<string> {
  const res = await fetch(
    `https://api.github.com/repos/${owner}/${repo}/contents/${path.split('/').map(encodeURIComponent).join('/')}?ref=${encodeURIComponent(branch)}`,
    { headers: { ...githubHeaders(token), Accept: 'application/vnd.github.raw' } },
  );

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`GitHub file fetch failed (${res.status}): ${body}`);
  }

  return res.text();
}

interface ContentsMeta {
  sha: string;
  size: number;
  name: string;
}

async function fetchContentsMeta(
  owner: string,
  repo: string,
  branch: string,
  path: string,
  token?: string,
): Promise<ContentsMeta> {
  const res = await fetch(
    `https://api.github.com/repos/${owner}/${repo}/contents/${path.split('/').map(encodeURIComponent).join('/')}?ref=${encodeURIComponent(branch)}`,
    { headers: { ...githubHeaders(token), Accept: 'application/vnd.github+json' } },
  );
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`GitHub file lookup failed (${res.status}): ${body}`);
  }
  const data = (await res.json()) as ContentsMeta;
  return data;
}

async function fetchBlobBytes(
  owner: string,
  repo: string,
  sha: string,
  token?: string,
): Promise<ArrayBuffer> {
  const res = await fetch(`https://api.github.com/repos/${owner}/${repo}/git/blobs/${sha}`, {
    headers: { ...githubHeaders(token), Accept: 'application/vnd.github.raw' },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`GitHub blob fetch failed (${res.status}): ${body}`);
  }
  return res.arrayBuffer();
}

export interface RawFileResult {
  path: string;
  bytes: Buffer;
  contentType: string;
  size: number;
  fetchedAt: string;
}

export async function fetchRawFile(
  filePath: string,
  forceRefresh = false,
  env: EnvRecord = typeof process !== 'undefined' ? process.env : {},
): Promise<RawFileResult> {
  const normalized = assertSafeRepoPath(filePath);
  const { owner, repo, branch, token } = getGithubConfig(env);
  const cacheKey = `raw:${owner}/${repo}/${branch}:${normalized}`;

  if (forceRefresh) cacheDelete(cacheKey);

  const cached = cacheGet<{ bytes: string; contentType: string; size: number }>(cacheKey);
  if (cached) {
    return {
      path: normalized,
      bytes: Buffer.from(cached.bytes, 'base64'),
      contentType: cached.contentType,
      size: cached.size,
      fetchedAt: new Date().toISOString(),
    };
  }

  const meta = await fetchContentsMeta(owner, repo, branch, normalized, token);
  let bytes: ArrayBuffer;

  if (meta.size > ONE_MB) {
    bytes = await fetchBlobBytes(owner, repo, meta.sha, token);
  } else if (isMarkdownPath(normalized) || normalized.endsWith('.txt') || normalized.endsWith('.csv')) {
    const text = await fetchTextViaContentsApi(owner, repo, branch, normalized, token);
    bytes = new TextEncoder().encode(text).buffer;
  } else {
    const viaRaw = await fetch(
      `https://api.github.com/repos/${owner}/${repo}/contents/${normalized.split('/').map(encodeURIComponent).join('/')}?ref=${encodeURIComponent(branch)}`,
      { headers: { ...githubHeaders(token), Accept: 'application/vnd.github.raw' } },
    );
    if (!viaRaw.ok) {
      bytes = await fetchBlobBytes(owner, repo, meta.sha, token);
    } else {
      bytes = await viaRaw.arrayBuffer();
    }
  }

  const buf = Buffer.from(bytes);
  const contentType = contentTypeForPath(normalized);
  const payload = { bytes: buf.toString('base64'), contentType, size: buf.length };
  cacheSet(cacheKey, payload, 60_000);
  return {
    path: normalized,
    bytes: buf,
    contentType,
    size: buf.length,
    fetchedAt: new Date().toISOString(),
  };
}
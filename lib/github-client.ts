import { cacheGet, cacheSet, cacheDeletePrefix, cacheDelete } from './cache.ts';
import { getGithubConfig, githubHeaders, type EnvRecord } from './github-config.ts';

export interface TreeNode {
  name: string;
  path: string;
  type: 'file' | 'dir';
  children?: TreeNode[];
}

export interface FlatTreeItem {
  path: string;
  type: 'blob' | 'tree';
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

export async function fetchMarkdownTree(
  forceRefresh = false,
  env: EnvRecord = typeof process !== 'undefined' ? process.env : {},
): Promise<{ tree: TreeNode[]; paths: string[]; fetchedAt: string }> {
  const { owner, repo, branch, token } = getGithubConfig(env);
  const cacheKey = `tree:${owner}/${repo}/${branch}`;

  if (forceRefresh) {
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
    tree: { path: string; type: string; mode: string }[];
    truncated: boolean;
  };

  if (data.truncated) {
    throw new Error('Repository tree was truncated; reduce repo size or use subtree fetching.');
  }

  const mdPaths = data.tree
    .filter((item) => item.type === 'blob' && item.path.toLowerCase().endsWith('.md'))
    .map((item) => item.path)
    .sort((a, b) => a.localeCompare(b));

  const tree = buildTreeFromPaths(mdPaths);
  const payload = { tree, paths: mdPaths };
  cacheSet(cacheKey, payload);
  return { ...payload, fetchedAt: new Date().toISOString() };
}

export function buildTreeFromPaths(paths: string[]): TreeNode[] {
  const root: TreeNode[] = [];

  for (const filePath of paths) {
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
    });
  }

  const sortNodes = (nodes: TreeNode[]): TreeNode[] =>
    nodes
      .map((n) => (n.children ? { ...n, children: sortNodes(n.children) } : n))
      .sort((a, b) => {
        if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
        return a.name.localeCompare(b.name);
      });

  return sortNodes(root);
}

export async function fetchMarkdownFile(
  filePath: string,
  forceRefresh = false,
  env: EnvRecord = typeof process !== 'undefined' ? process.env : {},
): Promise<{ path: string; content: string; sha?: string; fetchedAt: string }> {
  const { owner, repo, branch, token } = getGithubConfig(env);
  const normalized = filePath.replace(/^\/+/, '');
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

  const res = await fetch(
    `https://api.github.com/repos/${owner}/${repo}/contents/${normalized.split('/').map(encodeURIComponent).join('/')}?ref=${encodeURIComponent(branch)}`,
    { headers: { ...githubHeaders(token), Accept: 'application/vnd.github.raw' } },
  );

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`GitHub file fetch failed (${res.status}): ${body}`);
  }

  const content = await res.text();
  cacheSet(cacheKey, { content });
  return {
    path: normalized,
    content,
    fetchedAt: new Date().toISOString(),
  };
}

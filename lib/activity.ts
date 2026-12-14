import { cacheDelete, cacheGet, cacheSet } from './cache.ts';
import { getGithubConfig, githubHeaders, type EnvRecord } from './github-config.ts';
import { assertSafeRepoPath } from './path-security.ts';

export interface ActivityEntry {
  /** Repo-relative path ('' = whole repo). */
  path: string;
  date: string | null;
  message?: string;
  author?: string;
}

const ACTIVITY_TTL_MS = 5 * 60_000;
const MAX_PATHS = 12;

/** Parse the `paths` query value: comma separated, '.' means repo root. */
export function parseActivityPaths(raw: string | undefined | null): string[] {
  if (!raw) return [''];
  const out = raw
    .split(',')
    .map((p) => p.trim())
    .filter((p, i, all) => p.length > 0 && all.indexOf(p) === i)
    .map((p) => (p === '.' ? '' : assertSafeRepoPath(p)));
  return out.slice(0, MAX_PATHS);
}

/** Latest commit touching each path (date, subject, author). Cached for 5 minutes. */
export async function fetchActivity(
  paths: string[],
  forceRefresh = false,
  env: EnvRecord = typeof process !== 'undefined' ? process.env : {},
): Promise<{ entries: ActivityEntry[]; fetchedAt: string }> {
  const { owner, repo, branch, token } = getGithubConfig(env);
  const entries = await Promise.all(
    paths.slice(0, MAX_PATHS).map(async (path): Promise<ActivityEntry> => {
      const key = `activity:${owner}/${repo}/${branch}:${path}`;
      if (forceRefresh) cacheDelete(key);
      const cached = cacheGet<ActivityEntry>(key);
      if (cached) return cached;

      const qs = new URLSearchParams({ sha: branch, per_page: '1' });
      if (path) qs.set('path', path);
      const res = await fetch(`https://api.github.com/repos/${owner}/${repo}/commits?${qs}`, {
        headers: githubHeaders(token),
      });
      if (!res.ok) return { path, date: null };
      const data = (await res.json()) as {
        commit: { message: string; author?: { name?: string; date?: string }; committer?: { date?: string } };
      }[];
      const c = data[0]?.commit;
      const entry: ActivityEntry = {
        path,
        date: c?.committer?.date ?? c?.author?.date ?? null,
        message: c?.message.split('\n')[0],
        author: c?.author?.name,
      };
      cacheSet(key, entry, ACTIVITY_TTL_MS);
      return entry;
    }),
  );
  return { entries, fetchedAt: new Date().toISOString() };
}

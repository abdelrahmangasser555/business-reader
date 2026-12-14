export interface GithubConfig {
  owner: string;
  repo: string;
  branch: string;
  token?: string;
}

export type EnvRecord = Record<string, string | undefined>;

export function getGithubConfig(env: EnvRecord = typeof process !== 'undefined' ? process.env : {}): GithubConfig {
  return {
    owner: env.GITHUB_OWNER ?? 'abdelrahmangasser555',
    repo: env.GITHUB_REPO ?? 'business',
    branch: env.GITHUB_BRANCH ?? 'main',
    token: env.GITHUB_TOKEN,
  };
}

export function githubHeaders(token?: string): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'business-reader',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}
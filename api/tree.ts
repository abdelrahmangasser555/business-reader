import type { VercelRequest, VercelResponse } from '@vercel/node';
import { fetchRepositoryTree } from '../lib/github-client.ts';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';

  try {
    const data = await fetchRepositoryTree(forceRefresh);
    res.setHeader('Cache-Control', 'private, s-maxage=60, stale-while-revalidate=30');
    return res.status(200).json(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    const status = message.includes('404') ? 404 : 500;
    return res.status(status).json({ error: message });
  }
}
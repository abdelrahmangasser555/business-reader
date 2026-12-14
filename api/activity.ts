import type { VercelRequest, VercelResponse } from '@vercel/node';
import { fetchActivity, parseActivityPaths } from '../lib/activity.ts';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const raw = Array.isArray(req.query.paths) ? req.query.paths.join(',') : req.query.paths;
  const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
  try {
    const data = await fetchActivity(parseActivityPaths(raw), forceRefresh);
    res.setHeader('Cache-Control', 'private, s-maxage=300, stale-while-revalidate=60');
    return res.status(200).json(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    return res.status(message === 'Invalid path' ? 400 : 500).json({ error: message });
  }
}

import type { VercelRequest, VercelResponse } from '@vercel/node';
import { fetchRawFile } from '../lib/github-client.ts';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const pathParam = req.query.path;
  if (!pathParam || Array.isArray(pathParam)) {
    return res.status(400).json({ error: 'Query parameter "path" is required' });
  }

  const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
  const download = req.query.download === '1' || req.query.download === 'true';

  try {
    const data = await fetchRawFile(pathParam, forceRefresh);
    const filename = data.path.split('/').pop() ?? 'file';
    const disposition = download
      ? `attachment; filename="${filename}"`
      : `inline; filename="${filename}"`;

    res.setHeader('Content-Type', data.contentType);
    res.setHeader('Content-Disposition', disposition);
    res.setHeader('Content-Length', String(data.size));
    res.setHeader('Cache-Control', 'private, s-maxage=60, stale-while-revalidate=30');
    return res.status(200).send(data.bytes);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    const status = message.includes('404') || message.includes('Not Found') ? 404 : 500;
    return res.status(status).json({ error: message });
  }
}
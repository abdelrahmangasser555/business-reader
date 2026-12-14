import type { VercelRequest, VercelResponse } from '@vercel/node';
import { fetchMarkdownFile, fetchRawFile } from '../lib/github-client.ts';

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
  const raw = req.query.raw === '1' || req.query.raw === 'true';

  try {
    if (raw) {
      const data = await fetchRawFile(pathParam, forceRefresh);
      const filename = data.path.split('/').pop() ?? 'file';
      const download = req.query.download === '1' || req.query.download === 'true';
      res.setHeader('Content-Type', data.contentType);
      res.setHeader(
        'Content-Disposition',
        download ? `attachment; filename="${filename}"` : `inline; filename="${filename}"`,
      );
      res.setHeader('Content-Length', String(data.size));
      res.setHeader('Cache-Control', 'private, s-maxage=60, stale-while-revalidate=30');
      return res.status(200).send(data.bytes);
    }

    const data = await fetchMarkdownFile(pathParam, forceRefresh);
    res.setHeader('Cache-Control', 'private, s-maxage=60, stale-while-revalidate=30');
    return res.status(200).json(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    const status = message.includes('404') ? 404 : 500;
    return res.status(status).json({ error: message });
  }
}
// The Vercel function behind /api/scores.
import { makeBoard, upstash } from './scores.js';

const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const handle = url && token ? makeBoard(upstash(url, token)) : null;

export default async function api(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!handle) return res.status(503).json({ error: 'The leaderboard is not switched on.' });
  try {
    const ip = String(req.headers['x-real-ip'] || 'unknown');
    const [status, out] = await handle(req.method, req.body, req.headers['x-player'], ip);
    res.status(status).json(out);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'The leaderboard is not answering. Try again.' });
  }
}

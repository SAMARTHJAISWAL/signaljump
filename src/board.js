// Talks to /api/scores. If it is not there, the game simply has no leaderboard.
import { RULES } from './run.js';

export function makeClient(store) {
  let player = store.get('player', null);
  if (!player) { player = uuid(); store.set('player', player); }
  let ticket = null;
  async function call(body) {
    const res = await fetch('/api/scores', {
      method: body ? 'POST' : 'GET', headers: { 'x-player': player, ...(body && { 'content-type': 'application/json' }) },
      body: body && JSON.stringify(body), signal: AbortSignal.timeout(9000),
    });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(out.error || 'The leaderboard is not answering. Try again.');
    return out;
  }
  return {
    // A ticket is a course handed out by the server. Only runs on one can be saved.
    async fetchTicket() { try { const t = await call({ type: 'start' }); ticket = t.rules === RULES ? { ...t, at: Date.now() } : null; } catch { ticket = null; } },
    takeTicket() { const t = ticket; ticket = null; return t && Date.now() - t.at < 4 * 3600e3 ? t : null; },
    get ready() { return !!ticket; },
    read: () => call(),
    save: (id, name, run) => call({ type: 'save', id, name, rules: RULES, steps: run.steps, log: run.log }),
  };
}
function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join('-');
}

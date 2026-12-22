import { WebSocketServer } from 'ws';
import { Ball } from '../models/index.js';
let wss;
export const viewers = () => wss?.clients.size || 0;
export function broadcast(matchId, msg) {
  const data = JSON.stringify(msg);
  for (const c of wss.clients) {
    if (c.matchId !== matchId || c.readyState !== 1) continue;
    c.queue ? c.queue.push([msg.seq, data, msg.type]) : c.send(data);
  }
}
export function startHub(server) {
  wss = new WebSocketServer({ server, path: '/ws' });
  wss.on('connection', async (ws, req) => {
    const p = new URL(req.url, 'http://x').searchParams;
    ws.matchId = p.get('matchId') || 'demo';
    ws.on('error', () => ws.terminate());
    if (!p.has('since')) return;
    ws.queue = []; // hold live messages until the replay is sent
    let last = Number(p.get('since')) || 0;
    try {
      for await (const b of Ball.find({ matchId: ws.matchId, seq: { $gt: last } }).sort('seq').lean().cursor()) {
        ws.send(JSON.stringify({ ...b, type: 'ball' })); last = b.seq;
      }
      for (const [seq, data, type] of ws.queue) if (type !== 'ball' || seq > last) ws.send(data);
      ws.queue = null;
    } catch { ws.close(1011); }
  });
}

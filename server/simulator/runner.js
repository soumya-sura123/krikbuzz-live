import { newInnings, applyBall, randomOutcome, scorecard, points } from './engine.js';
import { Ball, Match, Prediction } from '../models/index.js';
import { broadcast, viewers } from '../sockets/hub.js';
import { commentary, template } from '../services/ai.js';

export const live = { seq: 0, cycle: 1, state: newInnings(), overRuns: 0 };
let chain = Promise.resolve();

function advance(b) {
  live.overRuns = b.overEnd || b.inningsEnd ? 0 : live.overRuns + b.runs;
  if (!b.inningsEnd) return;
  if (live.state.innings === 1) live.state = newInnings(2, live.state.runs + 1);
  else { live.state = newInnings(); live.cycle++; }
}

async function bowl() {
  const snapshot = structuredClone(live.state);
  const b = applyBall(live.state, randomOutcome());
  const doc = { ...b, matchId: 'demo', seq: live.seq + 1, cycle: live.cycle, commentary: template(b), score: scorecard(live.state) };
  try { await Ball.create(doc); } catch (e) { live.state = snapshot; throw e; }
  live.seq = doc.seq;
  broadcast('demo', { ...doc, type: 'ball' });
  if (b.overEnd || b.inningsEnd) await settle(live.cycle, b.innings, b.over, live.overRuns + b.runs);
  advance(b);
  if (viewers()) commentary(doc).then(async text => { // never blocks the feed
    if (!text) return;
    await Ball.updateOne({ matchId: 'demo', seq: doc.seq }, { commentary: text });
    broadcast('demo', { type: 'commentary', seq: doc.seq, commentary: text });
  }).catch(e => console.error(e.message));
  return doc;
}
async function settle(cycle, innings, over, runs) {
  const picks = await Prediction.find({ matchId: 'demo', cycle, innings, over, points: null });
  await Promise.all(picks.map(p => { p.points = points(p.bucket, runs); return p.save(); }));
  broadcast('demo', { type: 'leaderboard' });
}
export const step = () => (chain = chain.catch(() => {}).then(bowl));

export async function startSimulator() {
  await Match.updateOne({ _id: 'demo' }, { title: 'Hyderabad Hawks v Mumbai Mariners (simulated demo)', demo: true }, { upsert: true });
  const last = await Ball.findOne({ matchId: 'demo' }).sort('-seq').lean();
  if (last) { // rebuild state by replaying the current match
    live.seq = last.seq; live.cycle = last.cycle;
    for (const o of await Ball.find({ matchId: 'demo', cycle: last.cycle }).sort('seq').lean())
      advance(applyBall(live.state, { runs: o.runs, wicket: o.wicket, extra: o.extra || null }));
  }
  const loop = () => step().catch(e => console.error(e.message)).finally(() => setTimeout(loop, 2500));
  loop();
}

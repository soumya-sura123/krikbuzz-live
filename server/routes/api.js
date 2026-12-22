import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { User, Match, Ball, Prediction, ChatMessage } from '../models/index.js';
import { auth, sign, fail } from '../middleware/auth.js';
import { live, step } from '../simulator/runner.js';
import { scorecard, BUCKETS } from '../simulator/engine.js';
import { ask, isAbusive } from '../services/ai.js';
import { broadcast } from '../sockets/hub.js';

const r = Router();
const str = (v, min, max, name) => { if (typeof v !== 'string' || v.trim().length < min || v.length > max) throw fail(400, `${name} must be ${min}-${max} characters`); return v.trim(); };
const hits = new Map();
const limit = (key, max, ms) => {
  const now = Date.now(), list = (hits.get(key) || []).filter(t => now - t < ms);
  if (list.length >= max) throw fail(429, 'Too many requests. Wait a few seconds.');
  hits.set(key, [...list, now]);
};
r.get('/health', (req, res) => res.json({ status: 'ok' }));
r.post('/auth/signup', async (req, res) => {
  const b = req.body || {};
  const email = str(b.email, 5, 100, 'Email').toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) throw fail(400, 'Enter a valid email');
  const password = str(b.password, 6, 72, 'Password'), name = str(b.name, 2, 40, 'Name');
  if (await User.exists({ email })) throw fail(409, 'Email already registered');
  res.status(201).json(sign(await User.create({ name, email, password: await bcrypt.hash(password, 10) })));
});
r.post('/auth/login', async (req, res) => {
  const b = req.body || {};
  const u = await User.findOne({ email: String(b.email || '').toLowerCase().trim() });
  if (!u || !(await bcrypt.compare(String(b.password || '').trim(), u.password))) throw fail(401, 'Wrong email or password');
  res.json(sign(u));
});
r.get('/matches', async (req, res) => res.json({ matches: (await Match.find().lean()).map(m => ({ id: m._id, title: m.title, demo: m.demo, status: 'live', lastSeq: live.seq, score: scorecard(live.state) })) }));
r.param('id', (req, res, next, id) => { if (id !== 'demo') throw fail(404, 'Match not found'); next(); });
r.get('/matches/:id', (req, res) => res.json({ id: 'demo', demo: true, status: 'live', lastSeq: live.seq, score: scorecard(live.state) }));
r.get('/matches/:id/balls', async (req, res) => res.json({ balls: await Ball.find({ matchId: 'demo', seq: { $gt: Number(req.query.since) || 0 } }).sort('seq').lean() }));
r.post('/matches/:id/predictions', auth(), async (req, res) => {
  const { innings, over, bucket } = req.body || {};
  if (![1, 2].includes(innings) || !Number.isInteger(over) || over < 1 || over > 20 || !BUCKETS.includes(bucket)) throw fail(400, 'Send innings (1 or 2), over (1-20) and bucket (0-5, 6-10, 11+)');
  const s = live.state;
  const next = (innings === s.innings && over === s.over + 1) || (s.innings === 1 && innings === 2 && over === 1);
  if (!next) throw fail(409, 'Predictions are open only for the next over');
  try {
    res.status(201).json({ prediction: await Prediction.create({ user: req.user.id, matchId: 'demo', cycle: live.cycle, innings, over, bucket }) });
  } catch (e) { throw e.code === 11000 ? fail(409, 'You already predicted this over') : e; }
});
r.get('/matches/:id/leaderboard', async (req, res) => {
  const rows = await Prediction.aggregate([{ $match: { matchId: 'demo', points: { $ne: null } } }, { $group: { _id: '$user', points: { $sum: '$points' } } }, { $sort: { points: -1, _id: 1 } }, { $limit: 20 }, { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'u' } }]);
  res.json({ leaderboard: rows.map((x, i) => ({ rank: i + 1, name: x.u[0]?.name, points: x.points })) });
});
r.get('/matches/:id/chat', async (req, res) => res.json({ messages: (await ChatMessage.find({ matchId: 'demo' }).sort('-createdAt').limit(50).select('name text createdAt').lean()).reverse() }));
r.post('/matches/:id/chat', auth(), async (req, res) => {
  limit(`chat:${req.user.id}`, 5, 10000);
  const text = str(req.body?.text, 1, 300, 'Message');
  if (await isAbusive(text)) throw fail(422, 'Message blocked by moderation');
  const m = await ChatMessage.create({ user: req.user.id, name: req.user.name, matchId: 'demo', text });
  const message = { _id: m.id, name: m.name, text };
  broadcast('demo', { type: 'chat', message });
  res.status(201).json({ message });
});
r.post('/matches/:id/ask', async (req, res) => {
  limit(`ask:${req.ip}`, 10, 60000);
  const question = str(req.body?.question, 2, 200, 'Question');
  const recent = await Ball.find({ matchId: 'demo', cycle: live.cycle }).sort('-seq').limit(12).select('-_id innings over ball batter bowler runs extra wicket').lean();
  res.json({ answer: await ask(question, scorecard(live.state), recent) });
});
r.post('/matches/:id/simulate', auth('admin'), async (req, res) => res.json({ ball: await step() }));
export default r;

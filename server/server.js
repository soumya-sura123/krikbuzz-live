import 'dotenv/config';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import api from './routes/api.js';
import { startHub } from './sockets/hub.js';
import { startSimulator } from './simulator/runner.js';
import { User } from './models/index.js';

const { PORT = 5000, MONGO_URI, JWT_SECRET, CLIENT_URL = 'http://localhost:5173', ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
if (!MONGO_URI || !JWT_SECRET) { console.error('Set MONGO_URI and JWT_SECRET in server/.env'); process.exit(1); }
const app = express();
app.set('trust proxy', 1);
app.use(cors({ origin: CLIENT_URL }), express.json({ limit: '10kb' }));
app.use('/api', api);
app.use('/api', (req, res) => res.status(404).json({ error: 'Route not found' }));
const dist = path.resolve(import.meta.dirname, '../client/dist');
app.use(express.static(dist));
app.get('/{*page}', (req, res) => res.sendFile(path.join(dist, 'index.html')));
app.use((err, req, res, next) => {
  if (!err.status) console.error(err);
  res.status(err.status || 500).json({ error: err.status ? err.message : 'Server error' });
});

await mongoose.connect(MONGO_URI);
if (ADMIN_EMAIL && ADMIN_PASSWORD && !(await User.exists({ email: ADMIN_EMAIL })))
  await User.create({ name: 'Admin', email: ADMIN_EMAIL, password: await bcrypt.hash(ADMIN_PASSWORD, 10), role: 'admin' });
const server = http.createServer(app);
startHub(server);
await startSimulator();
server.listen(PORT, () => console.log(`Krikbuzz Live on http://localhost:${PORT}`));

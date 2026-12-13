import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import http from 'http';
import adminRoutes from './routes/admin.js';
import chatRoutes from './routes/chat.js';
import { attachSocket } from './socket.js';

const app = express();
const origins = (process.env.CLIENT_URL || 'http://localhost:5173').split(',').map((s) => s.trim().replace(/\/$/, ''));

app.use(cors({ origin: origins, credentials: true }));
app.use(express.json());

app.get('/', (_req, res) => res.send('School Management System API is running'));
app.get('/api/health', (_req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));
app.use('/api/admin', adminRoutes);
app.use('/api/chat', chatRoutes);

// Central error handler
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: err.message || 'Server error' });
});

const server = http.createServer(app);
attachSocket(server, origins);

const port = process.env.PORT || 5000;
server.listen(port, () => console.log(`API listening on port ${port}`));

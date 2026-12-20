import express from 'express';
import path from 'node:path';
import { loadUser } from './auth.js';
import authRoutes from './routes/auth.js';
import titleRoutes from './routes/titles.js';
import commentRoutes from './routes/comments.js';
import contactRoutes from './routes/contact.js';
import adminRoutes from './routes/admin.js';

export function createApp() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));
  app.use(express.static(path.join(import.meta.dirname, '../public')));
  // Built website (web/dist) if present, so one port serves everything in the demo.
  app.use(express.static(path.join(import.meta.dirname, '../../web/dist')));

  app.use('/api', loadUser);
  app.use('/api/auth', authRoutes);
  app.use('/api', titleRoutes);
  app.use('/api', commentRoutes);
  app.use('/api', contactRoutes);
  app.use('/api', adminRoutes);

  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (!err.status) console.error(err);
    res.status(err.status ?? 500).json({ error: err.status ? err.message : 'Server error' });
  });
  return app;
}

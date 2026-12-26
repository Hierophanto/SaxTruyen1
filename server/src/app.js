import express from 'express';
import path from 'node:path';
import { loadUser } from './auth.js';
import authRoutes from './routes/auth.js';
import titleRoutes from './routes/titles.js';
import commentRoutes from './routes/comments.js';
import contactRoutes from './routes/contact.js';
import adminRoutes from './routes/admin.js';
import libraryRoutes from './routes/library.js';
import mangadexRoutes from './routes/mangadex.js';
import uploadRoutes from './routes/uploads.js';

export function createApp() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));
  // nosniff: user uploads are served by their extension only, never guessed from the bytes as HTML or script.
  app.use(express.static(path.join(import.meta.dirname, '../public'), { setHeaders: (res) => res.set('X-Content-Type-Options', 'nosniff') }));
  // Built website (web/dist) if present, so one port serves everything in the demo.
  app.use(express.static(path.join(import.meta.dirname, '../../web/dist')));

  // Before loadUser: manga page images don't need the session lookup.
  app.use('/api/mangadex', mangadexRoutes);
  app.use('/api', loadUser);
  app.use('/api/auth', authRoutes);
  app.use('/api', titleRoutes);
  app.use('/api', commentRoutes);
  app.use('/api', contactRoutes);
  app.use('/api', adminRoutes);
  app.use('/api', libraryRoutes);
  app.use('/api', uploadRoutes);

  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

  // Let the DB enforce existence/uniqueness instead of pre-checking in each route.
  const dbErrors = {
    ER_NO_REFERENCED_ROW_2: [404, 'Not found'], // insert under a title that doesn't exist
    ER_DUP_ENTRY: [409, 'Already exists'], // username taken, or chapter number already used in the title
  };
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    const [status, error] = dbErrors[err.code] ?? (err.status ? [err.status, err.message] : [500, 'Server error']);
    if (status === 500) console.error(err);
    res.status(status).json({ error });
  });
  return app;
}

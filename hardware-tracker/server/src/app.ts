import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createHealthRouter } from './routes/health.js';
import { createDashboardRouter } from './routes/dashboard.js';
import { createNodesRouter } from './routes/nodes.js';
import { createTransactionsRouter } from './routes/transactions.js';
import { createDrivesRouter } from './routes/drives.js';
import { createWishlistRouter } from './routes/wishlist.js';
import { createOptionsRouter } from './routes/options.js';
import { createSettingsRouter } from './routes/settings.js';

export function createApp(db: DatabaseSync) {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '10mb' }));

  app.use('/api/health', createHealthRouter());
  app.use('/api/dashboard', createDashboardRouter(db));
  app.use('/api', createNodesRouter(db));
  app.use('/api/transactions', createTransactionsRouter(db));
  app.use('/api', createDrivesRouter(db));
  app.use('/api/wishlist', createWishlistRouter(db));
  app.use('/api', createOptionsRouter(db));
  app.use('/api', createSettingsRouter(db));

  // Serve built Vite client in production
  const clientDist = path.resolve(process.cwd(), 'dist', 'client');
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) {
        next();
        return;
      }
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  return app;
}

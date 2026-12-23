import notifications from './modules/notifications/notifications.routes.js';
import users from './modules/users/users.routes.js';
import signing from './modules/signing.js';
import customers, { directory } from './modules/customers.js';
import { requireAuth } from './middlewares/auth.js';
import { asyncHandler } from './utils/asyncHandler.js';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import morgan from 'morgan';
import { env } from './config/env.js';
import { pingDb } from './config/db.js';
import { notFound } from './middlewares/notFound.js';
import { errorHandler } from './middlewares/errorHandler.js';
import authRoutes from './modules/auth/auth.routes.js';
import contracts from './modules/contracts/contracts.routes.js';
import signatures from './modules/signatures/signatures.routes.js';
import tags from './modules/tags/tags.routes.js';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: env.clientOrigin }));
  app.use(morgan(env.nodeEnv === 'production' ? 'combined' : 'dev'));
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', async (_req, res) => {
    if (await pingDb()) return res.json({ status: 'ok', db: true });
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Không kết nối được database' } });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/notifications', notifications);
  app.use('/api/users', users);
  app.use('/api/signing', signing);
  app.use('/api/contracts', contracts);
  app.use('/api/signatures', signatures);
  app.use('/api/customers', customers);
  app.get(
    '/api/partners',
    requireAuth,
    asyncHandler(async (req, res) => {
      res.json(await directory(req.user.id));
    }),
  );
  app.use('/api/tags', tags);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

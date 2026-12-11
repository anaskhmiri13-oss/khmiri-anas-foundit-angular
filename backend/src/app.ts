import express, { type Express } from 'express';
import swaggerUi from 'swagger-ui-express';
import { openApiSpec } from './openapi.js';
import { authRouter } from './auth.js';
import { categoriesRouter } from './categories.js';
import { conversationsRouter } from './conversations.js';
import { errorHandler } from './errors.js';
import { reportsRouter } from './reports.js';
import { workflowsRouter } from './workflows.js';
import type { Store } from './store.js';

export function createApp(store: Store): Express {
  const app = express();

  app.disable('x-powered-by');

  const corsOrigin = process.env.CORS_ORIGIN;
  if (corsOrigin) {
    app.use((req, res, next) => {
      res.header('Access-Control-Allow-Origin', corsOrigin);
      res.header('Access-Control-Allow-Headers', 'Authorization, Content-Type');
      res.header('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
      if (req.method === 'OPTIONS') {
        res.sendStatus(204);
        return;
      }
      next();
    });
  }

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'foundit-api' });
  });

  app.use('/api/auth', authRouter(store));
  app.use('/api/categories', categoriesRouter(store));
  app.use('/api/reports', reportsRouter(store));
  app.use('/api/conversations', conversationsRouter(store));
  app.use('/api', workflowsRouter(store));

  app.get('/api-docs.json', (_req, res) => res.json(openApiSpec));
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

  app.use((_req, res) => {
    res.status(404).json({
      error: { code: 'NOT_FOUND', message: 'Route not found' },
    });
  });
  app.use(errorHandler);

  return app;
}

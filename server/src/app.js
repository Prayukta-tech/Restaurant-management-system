import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import { Server as SocketIOServer } from 'socket.io';
import { createDbConnection } from './db/index.js';
import { seedDatabase } from './db/seed.js';
import { createAuthMiddleware } from './middleware/auth.js';
import { createAuthRouter } from './routes/auth.js';
import { createBillingRouter } from './routes/billing.js';
import { createFeedbackAuditRouter } from './routes/feedbackAudit.js';
import { createInventoryReportsRouter } from './routes/inventoryReports.js';
import { createKdsRouter } from './routes/kds.js';
import { createMenuRouter } from './routes/menu.js';
import { createOrdersRouter } from './routes/orders.js';
import { createSettingsRouter } from './routes/settings.js';
import { createTablesRouter } from './routes/tables.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export async function createApp({ databaseUrl, dataDir, seed = true } = {}) {
  const dbConn = await createDbConnection({ databaseUrl, dataDir });
  await dbConn.runMigrations();
  if (seed) {
    await seedDatabase(dbConn.db);
  }

  const app = express();
  const server = http.createServer(app);
  const io = new SocketIOServer(server, {
    cors: { origin: '*', methods: ['GET', 'POST', 'PATCH', 'DELETE'] },
  });

  io.on('connection', (socket) => {
    socket.emit('CONNECTED', { status: 'ready', timestamp: new Date().toISOString() });
  });

  app.use(cors());
  app.use(express.json());

  const auth = createAuthMiddleware(dbConn.db);

  app.get('/api/health', (req, res) => {
    res.json({ ok: true, dialect: dbConn.dialect, timestamp: new Date().toISOString() });
  });

  app.use('/api', createAuthRouter(dbConn.db, auth));
  app.use('/api', createTablesRouter(dbConn.db, auth, io));
  app.use('/api/menu', createMenuRouter(dbConn.db, auth));
  app.use('/api/orders', createOrdersRouter(dbConn.db, auth, io));
  app.use('/api/kds', createKdsRouter(dbConn.db, auth, io));
  app.use('/api', createBillingRouter(dbConn.db, auth, io));
  app.use('/api', createInventoryReportsRouter(dbConn.db, auth, io));
  app.use('/api', createFeedbackAuditRouter(dbConn.db, auth));
  app.use('/api', createSettingsRouter(dbConn.db, auth, io));

  app.use('/api', (req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
  });

  const clientDistDir = path.resolve(__dirname, '..', '..', 'client', 'dist');
  if (fs.existsSync(clientDistDir)) {
    app.use(express.static(clientDistDir));
    app.get('*', (req, res) => {
      res.sendFile(path.join(clientDistDir, 'index.html'));
    });
  }

  app.use((err, req, res, next) => {
    const status = err.status || 500;
    if (status >= 500) {
      console.error(err);
    }
    res.status(status).json({
      error: err.message || 'Internal server error',
      ...(err.details ? { details: err.details } : {}),
    });
  });

  return { app, server, io, db: dbConn.db, dbConn };
}

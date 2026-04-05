import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { createServer } from 'http';
import { WebSocketServer } from 'ws';
import { authRoutes } from './routes/auth';
import { tagsRoutes } from './routes/tags';
import { alarmsRoutes } from './routes/alarms';
import { devicesRoutes } from './routes/devices';
import { anomaliesRoutes } from './routes/anomalies';
import { setupWebSocketHandler } from './websocket/handler';
import { mqttService } from './services/mqtt';
import { logger } from './config';
import { seed } from './db/seed';

const app = express();
const httpServer = createServer(app);

// ─── Middleware ────────────────────────────────────────────────────────────
app.use(helmet());
app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:3000', credentials: true }));
app.use(express.json());

// Request logger
app.use((req, _res, next) => {
  logger.info(`${req.method} ${req.path}`);
  next();
});

// ─── REST Routes ───────────────────────────────────────────────────────────
app.use('/auth', authRoutes);
app.use('/tags', tagsRoutes);
app.use('/alarms', alarmsRoutes);
app.use('/devices', devicesRoutes);
app.use('/anomalies', anomaliesRoutes);

app.get('/health', (_req, res) => res.json({ status: 'ok', uptime: process.uptime() }));

// ─── WebSocket ─────────────────────────────────────────────────────────────
const wss = new WebSocketServer({ server: httpServer, path: '/ws' });
setupWebSocketHandler(wss);

// ─── MQTT (edge → cloud ingestion) ────────────────────────────────────────

// ─── Start ──────────────────────────────────────────────────────────────────
const PORT = parseInt(process.env.PORT || '4000', 10);

(async () => {
  try {
    await seed();
    logger.info('Database seed complete');
  } catch (err) {
    logger.error('Database seed failed', { err: err instanceof Error ? err.message : err });
    process.exit(1);
  }

  mqttService.connect();

  httpServer.listen(PORT, () => {
    logger.info(`API gateway running on port ${PORT}`);
  });
})();

export { app, httpServer };

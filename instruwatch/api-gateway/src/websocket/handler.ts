import { WebSocketServer, WebSocket } from 'ws';
import { IncomingMessage } from 'http';
import jwt from 'jsonwebtoken';
import type { JwtPayload } from '../middleware/auth';
import type { WsMessage, WsMessageType } from '../../src/types';
import { logger } from '../config';

interface AuthenticatedClient extends WebSocket {
  userId: string;
  tenantId: string;
  role: string;
  isAlive: boolean;
}

// tenantId → Set of connected clients
const clientsByTenant = new Map<string, Set<AuthenticatedClient>>();

export function setupWebSocketHandler(wss: WebSocketServer) {
  // Heartbeat check every 30s to clean up dead connections
  const heartbeat = setInterval(() => {
    wss.clients.forEach((ws) => {
      const client = ws as AuthenticatedClient;
      if (!client.isAlive) {
        client.terminate();
        return;
      }
      client.isAlive = false;
      client.ping();
    });
  }, 30_000);

  wss.on('close', () => clearInterval(heartbeat));

  wss.on('connection', (ws: WebSocket, req: IncomingMessage) => {
    const client = ws as AuthenticatedClient;

    // ── Auth ─────────────────────────────────────────────────────────────
    const url = new URL(req.url!, `http://${req.headers.host}`);
    const token = url.searchParams.get('token');
    if (!token) {
      client.close(4001, 'Missing token');
      return;
    }

    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET || 'change-me') as JwtPayload;
      client.userId = payload.userId;
      client.tenantId = payload.tenantId;
      client.role = payload.role;
      client.isAlive = true;
    } catch {
      client.close(4001, 'Invalid token');
      return;
    }

    // ── Register client ───────────────────────────────────────────────────
    if (!clientsByTenant.has(client.tenantId)) {
      clientsByTenant.set(client.tenantId, new Set());
    }
    clientsByTenant.get(client.tenantId)!.add(client);
    logger.info(`WS client connected: ${client.userId} (tenant: ${client.tenantId})`);

    client.on('pong', () => { client.isAlive = true; });

    client.on('message', (data) => {
      try {
        const msg = JSON.parse(data.toString());
        if (msg.type === 'ping') {
          client.send(JSON.stringify({ type: 'pong', payload: null, timestamp: new Date().toISOString() }));
        }
      } catch { /* ignore */ }
    });

    client.on('close', () => {
      clientsByTenant.get(client.tenantId)?.delete(client);
      logger.info(`WS client disconnected: ${client.userId}`);
    });
  });
}

/**
 * Broadcast a message to all WebSocket clients belonging to a tenant.
 * Called by the MQTT service when new tag data or alarms arrive.
 */
export function broadcastToTenant<T>(tenantId: string, type: WsMessageType, payload: T) {
  const clients = clientsByTenant.get(tenantId);
  if (!clients || clients.size === 0) return;

  const message: WsMessage<T> = {
    type,
    payload,
    timestamp: new Date().toISOString(),
  };
  const serialized = JSON.stringify(message);

  clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(serialized);
    }
  });
}

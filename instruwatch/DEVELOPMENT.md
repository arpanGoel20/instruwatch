# Development Guide

## First-time setup

```bash
# 1. Install all dependencies
make install

# 2. Copy env file and configure
cp .env.example .env

# 3. Start infrastructure (InfluxDB, Postgres, EMQX, Redis)
make up

# 4. Apply database schema
make migrate

# 5. Seed demo data (users, devices, tags)
make seed

# 6. Start API gateway + frontend in watch mode
make dev
```

Open http://localhost:3000 and sign in with `operator@plant.com` / `instruwatch123`

---

## Service ports

| Service | Port | Notes |
|---|---|---|
| Frontend (Vite dev) | 3000 | Hot reload |
| API Gateway | 4000 | REST + WebSocket |
| ML Service | 8000 | FastAPI |
| InfluxDB | 8086 | UI at http://localhost:8086 |
| EMQX (MQTT) | 1883 | Broker |
| EMQX Dashboard | 18083 | admin / public |
| PostgreSQL | 5432 | |
| Redis | 6379 | |

---

## Testing the edge agent without hardware

You can simulate an edge agent publishing tag data directly to MQTT using `mosquitto_pub` or the EMQX dashboard.

**Using mosquitto_pub:**
```bash
# Install: brew install mosquitto  or  apt install mosquitto-clients

# Publish a fake tag reading
mosquitto_pub -h localhost -p 1883 \
  -t "instruwatch/tenant-001/site-001/tags/FIC-101" \
  -m '{"tagId":"FIC-101","tagName":"FIC-101","deviceId":"plc-reactor-01","value":45.2,"unit":"m³/h","quality":"good","timestamp":"2024-01-01T12:00:00Z"}'
```

The API gateway will receive this, write it to InfluxDB, evaluate alarm setpoints, and push the update to any connected WebSocket clients in real time.

**Using the EMQX dashboard:**
1. Open http://localhost:18083 (admin / public)
2. Go to **WebSocket Client** → connect
3. Publish to topic `instruwatch/{tenantId}/{siteId}/tags/{tagId}`

---

## Adding a new field protocol

1. Create `edge-agent/src/drivers/YourProtocolDriver.ts`:

```typescript
import type { TagConfig, TagReading } from '../index';

export class YourProtocolDriver {
  constructor(private options: { tags: TagConfig[]; onData: (r: TagReading) => void }) {}

  async start() {
    // Connect to device, start polling/subscribing
    // Call this.options.onData(reading) for each value
  }

  stop() {
    // Clean up connections
  }
}
```

2. Add a tag config file `edge-agent/src/config/tags.yourprotocol.json`
3. Import and start in `edge-agent/src/index.ts`

---

## Adding a new REST endpoint

1. Create `api-gateway/src/routes/yourroute.ts`
2. Use `authenticate` middleware for all routes
3. Use `requireRole('engineer')` for write operations
4. Mount in `api-gateway/src/index.ts`:

```typescript
import { yourRoutes } from './routes/yourroute';
app.use('/your-resource', yourRoutes);
```

---

## Database migrations

Schema changes go in `api-gateway/src/db/schema.sql`. For production, use a migration tool like [node-pg-migrate](https://github.com/salsita/node-pg-migrate) or [Flyway](https://flywaydb.org/).

---

## Environment variables reference

| Variable | Service | Description |
|---|---|---|
| `JWT_SECRET` | api-gateway | HMAC secret for JWT signing — change in production |
| `INFLUX_TOKEN` | api-gateway, ml-service | InfluxDB API token |
| `POSTGRES_URL` | api-gateway | Full connection string |
| `MQTT_URL` | api-gateway, edge-agent | Broker URL |
| `REDIS_URL` | api-gateway | Redis connection string |
| `MODBUS_HOST` | edge-agent | IP of Modbus device |
| `OPCUA_ENDPOINT` | edge-agent | OPC-UA server endpoint URL |
| `EDGE_SITE_ID` | edge-agent | Unique ID for this plant site |
| `EDGE_TENANT_ID` | edge-agent | Your tenant ID from the database |
| `VITE_API_URL` | frontend | API gateway base URL |
| `VITE_WS_URL` | frontend | WebSocket gateway URL |

---

## Demo accounts

| Role | Email | Password |
|---|---|---|
| Operator | operator@plant.com | instruwatch123 |
| Engineer | engineer@plant.com | instruwatch123 |
| Manager | manager@plant.com | instruwatch123 |
| Integrator | integrator@plant.com | instruwatch123 |

---

## Production checklist

- [ ] Change `JWT_SECRET` to a cryptographically random 64-char string
- [ ] Change all default passwords in `.env`
- [ ] Enable TLS on EMQX (port 8883)
- [ ] Enable TLS on the API gateway (or terminate at load balancer)
- [ ] Set InfluxDB retention policies for tag data
- [ ] Configure PostgreSQL connection pooling (PgBouncer)
- [ ] Set up log aggregation (Datadog, Grafana Loki, etc.)
- [ ] Configure Kubernetes resource limits per service
- [ ] Add rate limiting to the API gateway
- [ ] Set up anomaly scan job as a Kubernetes CronJob

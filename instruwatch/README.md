# InstruWatch

> Real-time instrumentation monitoring SaaS platform for industrial plants.

## Architecture

```
Field Devices (Sensors, PLCs, DCS)
        │
        ▼
Edge Agent (Node.js)          ← Runs on-site industrial PC
  ├─ ModbusDriver              ← Polls Modbus TCP registers
  ├─ OpcUaDriver               ← Subscribes to OPC-UA nodes
  ├─ LocalBuffer (SQLite)      ← Buffers data when offline
  └─ MqttPublisher             ← Sends to cloud over TLS
        │  MQTT over TLS
        ▼
Cloud (Docker / Kubernetes)
  ├─ EMQX Broker               ← MQTT message broker
  ├─ API Gateway (Node.js)     ← REST + WebSocket
  │    ├─ InfluxDB service      ← Reads/writes time-series
  │    ├─ Alarm service         ← ISA-18.2 setpoint evaluation
  │    └─ WebSocket handler     ← Push to browser clients
  ├─ InfluxDB                   ← Time-series tag data
  ├─ PostgreSQL                 ← Users, devices, alarms, config
  ├─ Redis                      ← Alarm state cache, pub/sub
  └─ ML Service (Python)        ← Anomaly detection
        │  WebSocket
        ▼
Frontend (React + TypeScript)
  ├─ Operator View              ← Live dashboards, alarm console
  ├─ Engineer View              ← Trends, device health, setpoints
  ├─ Manager View               ← Reports, audit logs, user mgmt
  └─ Integrator View            ← Device config, protocol setup
```

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, TypeScript, Recharts, Zustand |
| API Gateway | Node.js, Express, WebSocket (ws) |
| Edge Agent | Node.js, modbus-serial, node-opcua |
| ML Service | Python 3.11, FastAPI, scikit-learn |
| Time-series DB | InfluxDB 2.7 |
| Relational DB | PostgreSQL 15 |
| Message Broker | EMQX 5 (MQTT) |
| Cache | Redis 7 |
| Container | Docker Compose / Kubernetes |

## Quick Start

### Prerequisites
- Docker Desktop
- Node.js 20+
- Python 3.11+

### 1. Clone and configure
```bash
git clone https://github.com/your-org/instruwatch
cd instruwatch
cp .env.example .env
# Edit .env with your settings
```

### 2. Start infrastructure
```bash
npm run docker:up
# Starts: InfluxDB, PostgreSQL, EMQX, Redis
```

### 3. Start the API gateway
```bash
cd api-gateway
npm install
npm run dev
# Runs on http://localhost:4000
```

### 4. Start the frontend
```bash
cd frontend
npm install
npm run dev
# Runs on http://localhost:3000
```

### 5. Start the ML service
```bash
cd ml-service
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### 6. Start the edge agent (with a real device or simulator)
```bash
cd edge-agent
npm install
# Configure your device in src/config/tags.modbus.json
MODBUS_HOST=192.168.1.100 npm run dev
```

## Project Structure

```
instruwatch/
├── frontend/               # React SaaS frontend
│   └── src/
│       ├── components/     # TagCard, AlarmPanel, TrendChart, DeviceHealth
│       ├── hooks/          # useWebSocket, useTagData
│       ├── pages/          # OperatorView, EngineerView, Login
│       ├── services/       # api.ts — all HTTP calls
│       ├── store/          # Zustand stores (tags, alarms, devices)
│       └── types/          # Shared TypeScript interfaces
├── api-gateway/            # Node.js REST + WebSocket API
│   └── src/
│       ├── middleware/     # auth.ts (JWT + RBAC)
│       ├── routes/         # tags, alarms, devices, auth
│       ├── services/       # influxdb, mqtt, alarms, redis, postgres
│       ├── websocket/      # Real-time broadcast handler
│       └── db/             # schema.sql
├── edge-agent/             # Node.js on-site data collector
│   └── src/
│       ├── drivers/        # ModbusDriver, OpcUaDriver
│       ├── mqtt/           # MqttPublisher (cloud uplink)
│       ├── buffer/         # LocalBuffer (SQLite offline store)
│       └── config/         # tags.modbus.json, tags.opcua.json
├── ml-service/             # Python anomaly detection
│   ├── models/             # AnomalyDetector (z-score + IsolationForest)
│   ├── routers/            # predictions, health
│   ├── main.py
│   └── config.py
└── docker-compose.yml
```

## Role-Based Access

| Role | Dashboards | Trends | Alarms | Device Config | User Mgmt |
|---|---|---|---|---|---|
| operator | ✓ | — | Acknowledge | — | — |
| engineer | ✓ | ✓ | Acknowledge + Shelve | Read | — |
| manager | ✓ | ✓ | Full | Read | ✓ |
| integrator | ✓ | ✓ | Full | Full | — |

## Adding a New Protocol

1. Create `edge-agent/src/drivers/YourDriver.ts` implementing the same pattern as `ModbusDriver`
2. Add your tag config format to `src/config/tags.your-protocol.json`
3. Import and instantiate in `edge-agent/src/index.ts`

## Adding a New Tag Setpoint

```sql
INSERT INTO tag_setpoints (tenant_id, tag_id, lo, hi, hi_hi, deadband)
VALUES ('your-tenant-id', 'FIC-101', 10.0, 90.0, 100.0, 1.0);
```

## License
MIT

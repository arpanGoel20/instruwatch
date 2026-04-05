# 🚀 InstruWatch - Ready to Run!

## What's Been Prepared ✅

### 1. **Dependencies Installed**
- ✅ Root npm packages installed
- ✅ All workspace dependencies ready (api-gateway, frontend, edge-agent)
- ✅ Total: 517 npm packages, 0 errors

### 2. **Environment Configuration**
- ✅ `.env` file created with all necessary variables
- ✅ Configuration for all services (API, Frontend, Edge Agent, ML)
- ✅ Database credentials (PostgreSQL, InfluxDB, Redis)
- ✅ MQTT and service endpoints configured

### 3. **Documentation Created**
- ✅ `QUICK_START.md` - Fast setup guide
- ✅ `SETUP_GUIDE.md` - Detailed setup instructions
- ✅ `check-prerequisites.ps1` - Validates your system
- ✅ `setup.ps1` - Automated setup (PowerShell)
- ✅ `setup.bat` - Automated setup (Batch)

## What You Need to Do Next 🎯

### Step 1: Install Docker Desktop (if not already installed)
```
Download: https://www.docker.com/products/docker-desktop
Then start Docker Desktop application
```

### Step 2: Check Prerequisites (Optional)
```powershell
.\check-prerequisites.ps1
```

### Step 3: Run Setup
```powershell
# Automated setup (recommended)
.\setup.ps1

# OR manually run:
docker compose up -d
npm run dev
```

### Step 4: Open Application
```
Frontend:  http://localhost:3000
Login:     operator@plant.com / instruwatch123
```

---

## Quick Reference 📋

### Scripts Available
| Command | Purpose |
|---------|---------|
| `npm run dev` | Start frontend + API gateway |
| `npm run dev:edge` | Start edge agent |
| `npm run build` | Build all workspaces |
| `docker compose up -d` | Start infrastructure |
| `docker compose down` | Stop all services |
| `docker compose ps` | View running services |

### Service Ports
| Service | Port | URL |
|---------|------|-----|
| Frontend (Vite) | 3000 | http://localhost:3000 |
| API Gateway | 4000 | http://localhost:4000 |
| ML Service | 8000 | http://localhost:8000 |
| InfluxDB | 8086 | http://localhost:8086 |
| MQTT/EMQX | 1883 | mqtt://localhost:1883 |
| EMQX Dashboard | 18083 | http://localhost:18083 |
| PostgreSQL | 5432 | localhost:5432 |
| Redis | 6379 | localhost:6379 |

### Default Credentials
```
App:           operator@plant.com / instruwatch123
EMQX Dashboard: admin / public
InfluxDB:      admin / instruwatch123
PostgreSQL:    instruwatch / instruwatch123
```

---

## Architecture Overview 🏗️

```
Field Devices
    ↓
Edge Agent (Node.js) → MQTT
    ↓
Cloud Infrastructure
├─ EMQX Broker
├─ API Gateway (Node.js/Express)
├─ InfluxDB (Time-series)
├─ PostgreSQL (Relational)
├─ Redis (Cache)
├─ ML Service (Python/FastAPI)
    ↓
Frontend (React/Vite) → Real-time dashboards
```

---

## Project Structure 📁

```
instruwatch/
├── frontend/              # React + TypeScript + Vite
│   └── src/components/    # Dashboard, AlarmPanel, DeviceHealth, etc.
├── api-gateway/           # Node.js + Express + WebSocket
│   └── src/
│       ├── routes/        # REST endpoints
│       ├── services/      # Business logic
│       ├── db/            # Database schema & seed
│       └── middleware/    # Auth, CORS, etc.
├── edge-agent/            # Node.js industrial protocols
│   └── drivers/           # Modbus, OPC-UA
├── ml-service/            # Python + FastAPI
│   └── models/            # Anomaly detection
├── docker-compose.yml     # Infrastructure services
└── package.json           # Monorepo configuration
```

---

## Next Steps 🔧

1. **Ensure Docker is running**
   - Start Docker Desktop application
   - Verify: `docker --version`

2. **Run the setup script**
   ```powershell
   .\setup.ps1
   ```

3. **Wait for services to initialize** (30-60 seconds)

4. **Start development**
   ```powershell
   npm run dev
   ```

5. **Open browser**
   - http://localhost:3000
   - Login: operator@plant.com / instruwatch123

---

## Troubleshooting 🆘

### "Docker is not running"
→ Start Docker Desktop application

### "Port already in use"
```powershell
netstat -ano | findstr :3000
taskkill /PID <PID> /F
```

### "npm: command not found"
→ Install Node.js from https://nodejs.org/

### "psql: command not found" (optional)
→ Install PostgreSQL from https://www.postgresql.org/download/windows/

### Services won't connect
```powershell
docker compose restart
docker compose logs
```

---

## Additional Resources 📚

- **DEVELOPMENT.md** - Detailed development guide
- **README.md** - Technology stack & architecture
- **QUICK_START.md** - Fastest way to start
- **SETUP_GUIDE.md** - Complete setup information

---

## Key Features ✨

- ✨ Real-time tag monitoring dashboard
- 🚨 ISA-18.2 alarm management
- 📊 Time-series data with InfluxDB
- 🤖 ML-powered anomaly detection
- 🔌 Multi-protocol support (Modbus, OPC-UA)
- 📱 Responsive React frontend
- 🔐 JWT authentication
- 🔄 WebSocket real-time updates
- 📋 Role-based access (Operator/Engineer)

---

**You're all set! Run `.\setup.ps1` or `npm run dev` to start.** 🚀

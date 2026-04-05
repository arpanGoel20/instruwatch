# InstruWatch - Quick Start Guide

## Prerequisites Installation (Windows)

### 1. **Docker Desktop** (REQUIRED)
This project requires Docker to run the infrastructure services.
- Download: https://www.docker.com/products/docker-desktop
- Install and start Docker Desktop
- Verify: Open PowerShell and run `docker --version`

### 2. **Node.js** (Already have version 20+)
Verify: `node --version` ✓

### 3. **Python 3.11+** (For ML Service)
- Download: https://www.python.org/downloads/
- Install with "Add Python to PATH" checked
- Verify: `python --version`

---

## Setup Steps

### Step 1: Install Dependencies ✓
```powershell
cd "c:\Arpan Goel\AG_DOC\instruwatch\instruwatch"
npm install
```
**Status**: ✅ COMPLETED

### Step 2: Create Environment File ✓
```powershell
# The .env file has been created with default values
# No changes needed for local development
```
**Status**: ✅ COMPLETED

### Step 3: Start Docker Infrastructure
**Once Docker Desktop is installed and running:**
```powershell
cd "c:\Arpan Goel\AG_DOC\instruwatch\instruwatch"
docker compose up -d
```

This starts:
- ✓ InfluxDB (http://localhost:8086)
- ✓ PostgreSQL (localhost:5432)
- ✓ MQTT/EMQX (localhost:1883, Dashboard: http://localhost:18083)
- ✓ Redis (localhost:6379)
- ✓ API Gateway container (http://localhost:4000)

Verify with: `docker compose ps`

### Step 4: Setup Database
**After Docker services are running:**
```powershell
# Apply database schema
PGPASSWORD=instruwatch123 psql -h localhost -U instruwatch -d instruwatch -f "api-gateway/src/db/schema.sql"

# Seed demo data (users, devices, tags)
cd api-gateway
npx tsx src/db/seed.ts
```

### Step 5: Start Development Server
```powershell
# From project root
npm run dev
```

This starts in parallel:
- **Frontend**: http://localhost:3000 (React + hot reload)
- **API Gateway**: http://localhost:4000 (REST + WebSocket)

### Step 6: Optional - Start ML Service (Python)
```powershell
cd ml-service
python -m venv venv
venv\Scripts\activate  # On Windows
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

---

## Access the Application

### 🌐 **Frontend**
URL: http://localhost:3000
```
Username: operator@plant.com
Password: instruwatch123
```

### 📊 **InfluxDB Console**
URL: http://localhost:8086
```
Username: admin
Password: instruwatch123
Org: instruwatch
```

### 🔌 **MQTT Dashboard**
URL: http://localhost:18083
```
Username: admin
Password: public
```

---

## Service Ports Reference

| Service | Port | Purpose |
|---------|------|---------|
| Frontend Vite | 3000 | React dev server |
| API Gateway | 4000 | REST & WebSocket API |
| ML Service | 8000 | FastAPI anomaly detection |
| InfluxDB | 8086 | Time-series database |
| PostgreSQL | 5432 | Relational database |
| MQTT (EMQX) | 1883 | IoT message broker |
| EMQX Dashboard | 18083 | Broker management |
| Redis | 6379 | Cache & pub/sub |

---

## Testing Without Hardware

Simulate edge agent publishing tag data directly to MQTT:

```bash
# Install mosquitto client if needed
# Windows: choco install mosquitto-client
# Or use EMQX Dashboard WebSocket client

mosquitto_pub -h localhost -p 1883 \
  -t "instruwatch/tenant-001/site-001/tags/FIC-101" \
  -m '{"tagId":"FIC-101","tagName":"FIC-101","deviceId":"plc-reactor-01","value":45.2,"unit":"m³/h","quality":"good","timestamp":"2024-01-01T12:00:00Z"}'
```

---

## Troubleshooting

### Docker services won't start
```powershell
# Check Docker Desktop is running
# Verify using: docker ps

# Check logs
docker compose logs
docker compose logs influxdb  # specific service
```

### Can't connect to PostgreSQL
```powershell
# Make sure postgres service is running
docker compose ps postgres

# Check if psql is installed
psql --version
# If not, download from: https://www.postgresql.org/download/windows/
```

### Port already in use
```powershell
# Find what's using port 3000
netstat -ano | findstr :3000

# Kill the process (get the PID from above)
taskkill /PID <PID> /F
```

### Python venv issues
```powershell
# Force recreate venv
cd ml-service
rmdir /s /q venv
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
```

---

## Next Steps

1. **Install Docker Desktop** if not already installed
2. Run: `docker compose up -d`
3. Run: `npm run dev`
4. Open: http://localhost:3000
5. Login with `operator@plant.com` / `instruwatch123`

Enjoy! 🚀

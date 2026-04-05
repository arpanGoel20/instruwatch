# InstruWatch - Quick Start Checklist

## ✅ What's Been Done
- [x] Root dependencies installed (`npm install`)
- [x] Workspace dependencies ready (api-gateway, frontend, edge-agent)  
- [x] Environment file created (`.env` with defaults)
- [x] Setup scripts created (batch and PowerShell)
- [x] Documentation ready

## ⚠️ What You Need to Do

### 1. **Install Docker Desktop** (if not already installed)
- Download: https://www.docker.com/products/docker-desktop
- Install and start Docker
- Verify: Open terminal and run `docker --version`

### 2. **Install PostgreSQL Client Tools** (optional but recommended)
- Download: https://www.postgresql.org/download/windows/
- Or: Use WSL2 with Linux version
- Needed for: Database migrations and seeding

### 3. **Start the Project**

**Option A: Automated Setup (Recommended)**
```powershell
# Run the setup script
.\setup.ps1
```

**Option B: Manual Setup**
```powershell
# 1. Start infrastructure
docker compose up -d

# 2. Wait 30 seconds for services to be ready

# 3. Apply database schema (if psql installed)
$env:PGPASSWORD = "instruwatch123"
psql -h localhost -U instruwatch -d instruwatch -f "api-gateway\src\db\schema.sql"

# 4. Seed demo data
cd api-gateway
npx tsx src/db/seed.ts
cd ..

# 5. Start dev server
npm run dev
```

## 🚀 Running the Application

Once setup is complete:

```powershell
npm run dev
```

This will start in parallel:
- ✅ **Frontend** (Vite): http://localhost:3000
- ✅ **API Gateway**: http://localhost:4000

### Login Credentials
```
Email: operator@plant.com
Password: instruwatch123
```

## 📊 Accessing Services

| Service | URL | Credentials |
|---------|-----|-------------|
| **Frontend** | http://localhost:3000 | operator@plant.com / instruwatch123 |
| **InfluxDB** | http://localhost:8086 | admin / instruwatch123 |
| **MQTT Dashboard** | http://localhost:18083 | admin / public |
| **API Gateway** | http://localhost:4000 | - |
| **PostgreSQL** | localhost:5432 | instruwatch / instruwatch123 |

## 🚦 Verify Services

```powershell
# Check all Docker containers are running
docker compose ps

# View service logs
docker compose logs -f

# Stop everything
docker compose down
```

## 🔧 Optional Services

### ML Service (Python/FastAPI)
```powershell
cd ml-service

# Create virtual environment
python -m venv venv
venv\Scripts\activate  # Windows

# Install dependencies
pip install -r requirements.txt

# Run service
uvicorn main:app --reload --port 8000
# Access: http://localhost:8000/docs
```

### Edge Agent (Local Testing)
```powershell
npm run dev --workspace=edge-agent
```

## 📝 Project Structure

```
instruwatch/
├── frontend/          # React + Vite (port 3000)
├── api-gateway/       # Node.js Express (port 4000)
├── edge-agent/        # Node.js MQTT publisher
├── ml-service/        # Python FastAPI (port 8000)
├── docker-compose.yml # Infrastructure services
├── DEVELOPMENT.md     # Detailed dev guide
└── package.json       # Root workspace config
```

## 🧪 Testing Without Hardware

Publish test data to MQTT:

```bash
mosquitto_pub -h localhost -p 1883 \
  -t "instruwatch/tenant-001/site-001/tags/FIC-101" \
  -m '{"tagId":"FIC-101","tagName":"FIC-101","deviceId":"plc-reactor-01","value":45.2,"unit":"m³/h","quality":"good","timestamp":"2024-01-01T12:00:00Z"}'
```

Or use EMQX Dashboard WebSocket client at http://localhost:18083

## ❌ Troubleshooting

### Docker not found
```
Solution: Install Docker Desktop from https://www.docker.com/
```

### Port already in use
```powershell
# Check what's using a port (example: port 3000)
netstat -ano | findstr :3000

# Kill the process
taskkill /PID <PID> /F
```

### psql not found
```
Solution: Install PostgreSQL client tools
Download: https://www.postgresql.org/download/windows/
```

### Services won't start
```powershell
# View detailed logs
docker compose logs

# Restart services
docker compose restart

# Rebuild and restart
docker compose down
docker compose up -d
```

### Frontend shows "Cannot GET /"
```
Wait a few seconds for Vite to start
Check terminal for "VITE v5.0.0 ready in X ms"
```

## 📚 Additional Resources

- **DEVELOPMENT.md** - Full development guide
- **README.md** - Architecture overview
- **docker-compose.yml** - Service configuration
- **SETUP_GUIDE.md** - Detailed setup instructions

---

**Ready?** Run `.\setup.ps1` or `npm run dev` 🚀

# 📖 InstruWatch Setup Index

## Start Here 👇

**Read this file first:** `READY_TO_RUN.md`
- Overview of what's been prepared
- Quick reference for all services
- Next steps to launch

---

## Setup Guides 📚

### 1. **QUICK_START.md** (Fastest)
Best for: Getting running immediately
- Checklist of what's done
- Step-by-step to launch
- Common commands
- Troubleshooting

### 2. **SETUP_GUIDE.md** (Detailed)
Best for: Understanding the full setup
- Complete prerequisites
- Detailed step-by-step
- All configuration options
- Service information

### 3. **DEVELOPMENT.md** (Original)
Best for: Development details
- Architecture overview
- Adding new features
- Testing edge agent
- Environment setup

---

## Automation Scripts 🤖

### Quick Setup (Choose One)

**PowerShell (Recommended):**
```powershell
.\setup.ps1
```

**Batch (Windows CMD):**
```batch
setup.bat
```

**Both scripts will:**
1. ✅ Start Docker infrastructure
2. ✅ Wait for services to be ready
3. ✅ Apply database schema
4. ✅ Seed demo data
5. ✅ Show status of all services

---

## Verification Tools ✔️

### Check Prerequisites
```powershell
.\check-prerequisites.ps1
```

Shows if you have:
- ✓ Node.js installed
- ✓ Docker installed & running
- ✓ PostgreSQL client (optional)
- ✓ Python (optional)
- ✓ All project files ready

---

## Direct Commands 🚀

### Option 1: Automated
```powershell
.\setup.ps1
# Then:
npm run dev
```

### Option 2: Manual
```powershell
# 1. Start infrastructure
docker compose up -d

# 2. Wait 30 seconds

# 3. Setup database (optional)
cd api-gateway
npx tsx src/db/seed.ts
cd ..

# 4. Start dev server
npm run dev
```

### Option 3: Services Separately
```powershell
# Terminal 1 - Infrastructure
docker compose up -d

# Terminal 2 - Frontend
npm run dev --workspace=frontend

# Terminal 3 - API Gateway
npm run dev --workspace=api-gateway

# Terminal 4 - ML Service (Python)
cd ml-service && uvicorn main:app --reload

# Terminal 5 - Edge Agent (optional)
npm run dev --workspace=edge-agent
```

---

## File Structure 📁

```
instruwatch/
├── READY_TO_RUN.md          ← START HERE
├── QUICK_START.md           ← Quick setup
├── SETUP_GUIDE.md           ← Detailed setup
├── DEVELOPMENT.md           ← Original dev guide
├── README.md                ← Architecture
├── .env                     ← Configuration (created)
│
├── setup.ps1                ← Automated setup (PowerShell)
├── setup.bat                ← Automated setup (Batch)
├── check-prerequisites.ps1  ← Verify your system
│
├── package.json             ← Root workspace
├── docker-compose.yml       ← Infrastructure config
├── Makefile                 ← Build tasks
│
├── frontend/                ← React app (port 3000)
├── api-gateway/             ← Node backend (port 4000)
├── edge-agent/              ← Industrial protocols
└── ml-service/              ← Python FastAPI (port 8000)
```

---

## Quick Navigation 🗺️

| I want to... | Do this |
|---|---|
| **Get running NOW** | Read `READY_TO_RUN.md` → Run `setup.ps1` |
| **Understand everything** | Read `SETUP_GUIDE.md` |
| **Check if I have everything** | Run `check-prerequisites.ps1` |
| **Manual step-by-step** | Read `QUICK_START.md` |
| **Understand architecture** | Read `README.md` |
| **Development details** | Read `DEVELOPMENT.md` |
| **Run frontend only** | `npm run dev --workspace=frontend` |
| **Run API only** | `npm run dev --workspace=api-gateway` |
| **Stop everything** | `docker compose down` |

---

## What's Been Done ✅

- ✅ All npm dependencies installed (517 packages)
- ✅ `.env` configuration file created
- ✅ Setup automation scripts created
- ✅ Comprehensive documentation written
- ✅ Prerequisite checker script ready
- ✅ All workspaces configured (frontend, api-gateway, edge-agent)

---

## What You Need ⚠️

1. **Docker Desktop** - Download from https://www.docker.com/
2. **PostgreSQL client** (optional) - For database seeding
3. **Python 3.11+** (optional) - For ML service only

---

## Status 🎯

| Item | Status |
|------|--------|
| Dependencies | ✅ Installed |
| Configuration | ✅ Ready |
| Documentation | ✅ Complete |
| Automation Scripts | ✅ Created |
| Docker Services | ⏳ Ready to launch |
| Database | ⏳ Ready to seed |
| Frontend | ⏳ Ready to start |
| API Gateway | ⏳ Ready to start |

---

## Next Step 👉

**Open `READY_TO_RUN.md` and follow the 4 simple steps to launch!**

Or jump straight to:
```powershell
.\setup.ps1
```

---

Created for InstruWatch - Industrial Monitoring Platform 🏭

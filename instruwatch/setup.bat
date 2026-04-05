@echo off
REM InstruWatch Setup Script for Windows
REM This script automates the infrastructure setup after Docker is running

echo.
echo ========================================
echo InstruWatch Setup Script
echo ========================================
echo.

REM Check if Docker is running
docker ps >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Docker is not running!
    echo Please start Docker Desktop and run this script again.
    pause
    exit /b 1
)
echo [OK] Docker is running

echo.
echo Step 1: Starting Docker infrastructure...
docker compose up -d
if errorlevel 1 (
    echo [ERROR] Failed to start Docker services
    pause
    exit /b 1
)
echo [OK] Docker services started
docker compose ps

echo.
echo Waiting for services to be ready (30 seconds)...
timeout /t 30 /nobreak

echo.
echo Step 2: Checking PostgreSQL connection...
REM Try to connect to PostgreSQL
echo SELECT 1; | psql -h localhost -U instruwatch -d instruwatch >nul 2>&1
if errorlevel 1 (
    echo [WARNING] Could not connect to PostgreSQL
    echo Make sure psql is installed (PostgreSQL client tools)
    echo Download from: https://www.postgresql.org/download/windows/
) else (
    echo [OK] PostgreSQL is accessible
    
    echo.
    echo Step 3: Applying database schema...
    PGPASSWORD=instruwatch123 psql -h localhost -U instruwatch -d instruwatch -f "api-gateway\src\db\schema.sql"
    if errorlevel 1 (
        echo [WARNING] Failed to apply schema
    ) else (
        echo [OK] Database schema applied
    )
    
    echo.
    echo Step 4: Seeding demo data...
    cd api-gateway
    call npx tsx src/db/seed.ts
    cd ..
    if errorlevel 1 (
        echo [WARNING] Failed to seed database
    ) else (
        echo [OK] Database seeded with demo data
    )
)

echo.
echo ========================================
echo Setup Complete!
echo ========================================
echo.
echo Services Available:
echo   Frontend:     http://localhost:3000
echo   API Gateway:  http://localhost:4000
echo   InfluxDB:     http://localhost:8086
echo   MQTT:         http://localhost:1883
echo   EMQX Console: http://localhost:18083
echo.
echo Next: Run 'npm run dev' to start the frontend and API gateway
echo.
pause

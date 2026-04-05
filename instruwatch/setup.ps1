#!/usr/bin/env pwsh
# InstruWatch Setup Script for Windows (PowerShell)
# This script automates the infrastructure setup after Docker is running

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "InstruWatch Setup Script" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Check if Docker is running
$dockerRunning = $false
try {
    docker ps >$null 2>&1
    $dockerRunning = $true
    Write-Host "[OK] Docker is running" -ForegroundColor Green
} catch {
    Write-Host "[ERROR] Docker is not running!" -ForegroundColor Red
    Write-Host "Please start Docker Desktop and run this script again." -ForegroundColor Yellow
    exit 1
}

Write-Host ""
Write-Host "Step 1: Starting Docker infrastructure..." -ForegroundColor Yellow
docker compose up -d

if ($LASTEXITCODE -ne 0) {
    Write-Host "[ERROR] Failed to start Docker services" -ForegroundColor Red
    exit 1
}

Write-Host "[OK] Docker services started" -ForegroundColor Green
docker compose ps

Write-Host ""
Write-Host "Waiting for services to be ready (30 seconds)..." -ForegroundColor Yellow
Start-Sleep -Seconds 30

Write-Host ""
Write-Host "Step 2: Checking PostgreSQL connection..." -ForegroundColor Yellow

# Check if psql is available
$psqlAvailable = $false
try {
    psql --version >$null 2>&1
    $psqlAvailable = $true
} catch {
    $psqlAvailable = $false
}

if (-not $psqlAvailable) {
    Write-Host "[WARNING] psql (PostgreSQL client) not found" -ForegroundColor Yellow
    Write-Host "Please install PostgreSQL client tools from: https://www.postgresql.org/download/windows/" -ForegroundColor Yellow
    Write-Host "Or download the Windows installer and select 'Command Line Tools'" -ForegroundColor Yellow
} else {
    Write-Host "[OK] PostgreSQL is accessible" -ForegroundColor Green
    
    Write-Host ""
    Write-Host "Step 3: Applying database schema..." -ForegroundColor Yellow
    $env:PGPASSWORD = "instruwatch123"
    psql -h localhost -U instruwatch -d instruwatch -f "api-gateway\src\db\schema.sql"
    
    if ($LASTEXITCODE -ne 0) {
        Write-Host "[WARNING] Failed to apply schema" -ForegroundColor Yellow
    } else {
        Write-Host "[OK] Database schema applied" -ForegroundColor Green
    }
    
    Write-Host ""
    Write-Host "Step 4: Seeding demo data..." -ForegroundColor Yellow
    Push-Location api-gateway
    npx tsx src/db/seed.ts
    Pop-Location
    
    if ($LASTEXITCODE -ne 0) {
        Write-Host "[WARNING] Failed to seed database" -ForegroundColor Yellow
    } else {
        Write-Host "[OK] Database seeded with demo data" -ForegroundColor Green
    }
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Setup Complete!" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Services Available:" -ForegroundColor Green
Write-Host "  Frontend:     http://localhost:3000" -ForegroundColor Yellow
Write-Host "  API Gateway:  http://localhost:4000" -ForegroundColor Yellow
Write-Host "  InfluxDB:     http://localhost:8086" -ForegroundColor Yellow
Write-Host "  MQTT:         http://localhost:1883" -ForegroundColor Yellow
Write-Host "  EMQX Console: http://localhost:18083" -ForegroundColor Yellow
Write-Host ""
Write-Host "Default Credentials:" -ForegroundColor Green
Write-Host "  App Login: operator@plant.com / instruwatch123" -ForegroundColor Yellow
Write-Host "  EMQX: admin / public" -ForegroundColor Yellow
Write-Host ""
Write-Host "Next Steps:" -ForegroundColor Cyan
Write-Host "  1. Open http://localhost:3000 in your browser" -ForegroundColor White
Write-Host "  2. Or run: npm run dev" -ForegroundColor White
Write-Host ""

#!/usr/bin/env pwsh
# InstruWatch Prerequisites Checker
# Validates that all required tools are installed

Write-Host ""
Write-Host "╔════════════════════════════════════════╗" -ForegroundColor Cyan
Write-Host "║  InstruWatch Prerequisites Checker      ║" -ForegroundColor Cyan
Write-Host "╚════════════════════════════════════════╝" -ForegroundColor Cyan
Write-Host ""

$allGood = $true

# Check Node.js
Write-Host "Checking Node.js..." -ForegroundColor Yellow
try {
    $nodeVersion = node --version
    Write-Host "  ✓ Node.js $nodeVersion" -ForegroundColor Green
} catch {
    Write-Host "  ✗ Node.js not found" -ForegroundColor Red
    Write-Host "    Download: https://nodejs.org/" -ForegroundColor Yellow
    $allGood = $false
}

# Check npm
Write-Host "Checking npm..." -ForegroundColor Yellow
try {
    $npmVersion = npm --version
    Write-Host "  ✓ npm $npmVersion" -ForegroundColor Green
} catch {
    Write-Host "  ✗ npm not found" -ForegroundColor Red
    $allGood = $false
}

# Check Docker
Write-Host "Checking Docker..." -ForegroundColor Yellow
try {
    $dockerVersion = docker --version
    Write-Host "  ✓ $dockerVersion" -ForegroundColor Green
    
    $isDockerRunning = docker ps >$null 2>&1
    if ($isDockerRunning) {
        Write-Host "  ✓ Docker daemon is running" -ForegroundColor Green
    } else {
        Write-Host "  ⚠ Docker daemon is not running" -ForegroundColor Yellow
        Write-Host "    Please start Docker Desktop" -ForegroundColor Yellow
    }
} catch {
    Write-Host "  ✗ Docker not found" -ForegroundColor Red
    Write-Host "    Download: https://www.docker.com/products/docker-desktop" -ForegroundColor Yellow
    $allGood = $false
}

# Check Docker Compose
Write-Host "Checking Docker Compose..." -ForegroundColor Yellow
try {
    $composeVersion = docker compose version
    Write-Host "  ✓ Docker Compose available" -ForegroundColor Green
} catch {
    Write-Host "  ⚠ Docker Compose not found" -ForegroundColor Yellow
    Write-Host "    Usually included with Docker Desktop" -ForegroundColor Yellow
}

# Check PostgreSQL Client (optional)
Write-Host "Checking PostgreSQL Client..." -ForegroundColor Yellow
try {
    $psqlVersion = psql --version
    Write-Host "  ✓ $psqlVersion" -ForegroundColor Green
} catch {
    Write-Host "  ⚠ PostgreSQL client (psql) not found (optional)" -ForegroundColor DarkYellow
    Write-Host "    Download: https://www.postgresql.org/download/windows/" -ForegroundColor Yellow
}

# Check Python (optional)
Write-Host "Checking Python..." -ForegroundColor Yellow
try {
    $pythonVersion = python --version
    Write-Host "  ✓ $pythonVersion (for ML Service)" -ForegroundColor Green
} catch {
    Write-Host "  ⚠ Python not found (optional, needed for ML service)" -ForegroundColor DarkYellow
    Write-Host "    Download: https://www.python.org/downloads/" -ForegroundColor Yellow
}

# Check project files
Write-Host "Checking project files..." -ForegroundColor Yellow
$projectFiles = @(
    "package.json",
    ".env",
    "docker-compose.yml",
    "api-gateway/package.json",
    "frontend/package.json",
    "edge-agent/package.json"
)

foreach ($file in $projectFiles) {
    if (Test-Path $file) {
        Write-Host "  ✓ $file" -ForegroundColor Green
    } else {
        Write-Host "  ✗ $file - missing" -ForegroundColor Red
        $allGood = $false
    }
}

Write-Host ""
Write-Host "╔════════════════════════════════════════╗" -ForegroundColor Cyan
if ($allGood) {
    Write-Host "║  ✓ All prerequisites are met!         ║" -ForegroundColor Green
} else {
    Write-Host "║  ⚠ Some prerequisites are missing      ║" -ForegroundColor Yellow
}
Write-Host "╚════════════════════════════════════════╝" -ForegroundColor Cyan
Write-Host ""

if ($allGood) {
    Write-Host "Next step: Run '.\setup.ps1' to initialize infrastructure" -ForegroundColor Green
    Write-Host "           Or: npm run dev" -ForegroundColor Green
} else {
    Write-Host "Please install the missing prerequisites and try again." -ForegroundColor Yellow
}

Write-Host ""

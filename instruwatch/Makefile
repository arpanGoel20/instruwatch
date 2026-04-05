.PHONY: up down dev seed logs clean

# ─── Infrastructure ───────────────────────────────────────────────────────

up:
	docker compose up -d
	@echo "✓ Infrastructure started"
	@echo "  InfluxDB  → http://localhost:8086"
	@echo "  EMQX      → http://localhost:18083  (admin/public)"
	@echo "  Postgres  → localhost:5432"
	@echo "  Redis     → localhost:6379"

down:
	docker compose down

logs:
	docker compose logs -f

# ─── Development ──────────────────────────────────────────────────────────

install:
	npm install
	cd ml-service && python -m venv venv && . venv/bin/activate && pip install -r requirements.txt

dev: up
	npx concurrently \
	  "npm run dev --workspace=api-gateway" \
	  "npm run dev --workspace=frontend" \
	  --names "api,web" \
	  --prefix-colors "blue,green"

dev:edge:
	npm run dev --workspace=edge-agent

dev:ml:
	cd ml-service && . venv/bin/activate && uvicorn main:app --reload --port 8000

# ─── Database ─────────────────────────────────────────────────────────────

seed:
	cd api-gateway && npx tsx src/db/seed.ts
	@echo "✓ Database seeded with demo data"
	@echo "  Login at http://localhost:3000"
	@echo "  operator@plant.com / instruwatch123"

migrate:
	PGPASSWORD=instruwatch123 psql -h localhost -U instruwatch -d instruwatch -f api-gateway/src/db/schema.sql
	@echo "✓ Schema applied"

# ─── Build ────────────────────────────────────────────────────────────────

build:
	npm run build --workspaces
	cd ml-service && . venv/bin/activate && python -m py_compile main.py
	@echo "✓ All services built"

# ─── Cleanup ──────────────────────────────────────────────────────────────

clean:
	docker compose down -v
	find . -name "node_modules" -type d -prune -exec rm -rf {} +
	find . -name "dist" -type d -prune -exec rm -rf {} +
	find . -name "__pycache__" -type d -prune -exec rm -rf {} +
	rm -rf ml-service/venv
	@echo "✓ Clean complete"

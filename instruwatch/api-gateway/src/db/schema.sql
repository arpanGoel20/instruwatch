-- ─── InstruWatch Database Schema ─────────────────────────────────────────────

-- Tenants (one per plant/company)
CREATE TABLE tenants (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        TEXT NOT NULL,
  slug        TEXT UNIQUE NOT NULL,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- Users with role-based access
CREATE TABLE users (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  email       TEXT UNIQUE NOT NULL,
  password    TEXT NOT NULL,          -- bcrypt hash
  role        TEXT NOT NULL CHECK (role IN ('operator','engineer','manager','integrator')),
  last_login  TIMESTAMPTZ,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- Refresh tokens
CREATE TABLE refresh_tokens (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token       TEXT NOT NULL,
  expires_at  TIMESTAMPTZ NOT NULL,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- Devices (PLCs, sensors, gateways)
CREATE TABLE devices (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name           TEXT NOT NULL,
  type           TEXT NOT NULL,         -- 'PLC', 'Transmitter', 'Flow meter', etc.
  protocol       TEXT NOT NULL,         -- 'modbus-tcp', 'opc-ua', 'hart', etc.
  address        TEXT NOT NULL,         -- IP address or bus address
  health_status  TEXT DEFAULT 'healthy',
  health_score   INT DEFAULT 100,
  last_seen      TIMESTAMPTZ,
  config         JSONB DEFAULT '{}',    -- Protocol-specific config
  created_at     TIMESTAMPTZ DEFAULT NOW()
);

-- Tag metadata (engineering config, separate from time-series values in InfluxDB)
CREATE TABLE tag_configs (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  device_id   UUID NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  tag_id      TEXT NOT NULL,            -- Matches InfluxDB tag
  name        TEXT NOT NULL,            -- Instrument tag number e.g. FIC-101
  description TEXT,
  unit        TEXT,
  scan_rate   INT DEFAULT 1000,         -- Milliseconds
  enabled     BOOLEAN DEFAULT TRUE,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (tenant_id, tag_id)
);

-- Alarm setpoints per tag (ISA-18.2)
CREATE TABLE tag_setpoints (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  tag_id      TEXT NOT NULL,
  lo_lo       FLOAT,
  lo          FLOAT,
  hi          FLOAT,
  hi_hi       FLOAT,
  deadband    FLOAT DEFAULT 0,          -- Prevents alarm chatter
  updated_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_by  UUID REFERENCES users(id),
  UNIQUE (tenant_id, tag_id)
);

-- Alarms (active, acknowledged, cleared, shelved)
CREATE TABLE alarms (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  tag_id           TEXT NOT NULL,
  tag_name         TEXT NOT NULL,
  description      TEXT,
  priority         INT NOT NULL CHECK (priority BETWEEN 1 AND 4),
  state            TEXT NOT NULL DEFAULT 'active'
                     CHECK (state IN ('active','acknowledged','cleared','shelved')),
  triggered_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  acknowledged_at  TIMESTAMPTZ,
  acknowledged_by  UUID REFERENCES users(id),
  ack_comment      TEXT,
  cleared_at       TIMESTAMPTZ,
  shelved_until    TIMESTAMPTZ,
  shelved_by       UUID REFERENCES users(id),
  value            FLOAT,
  setpoint         FLOAT,
  unit             TEXT,
  -- Prevent duplicate active alarms for the same tag
  UNIQUE (tenant_id, tag_id, state) DEFERRABLE INITIALLY DEFERRED
);

-- Anomaly detections from ML service
CREATE TABLE anomalies (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  tag_id          TEXT NOT NULL,
  tag_name        TEXT NOT NULL,
  detected_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  severity        TEXT CHECK (severity IN ('low','medium','high')),
  score           FLOAT NOT NULL,       -- 0–1
  description     TEXT,                 -- AI-generated insight
  baseline_mean   FLOAT,
  baseline_std    FLOAT,
  current_value   FLOAT,
  acknowledged    BOOLEAN DEFAULT FALSE
);

-- Calibration records for device health
CREATE TABLE calibration_records (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  device_id       UUID NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  tag_id          TEXT NOT NULL,
  calibrated_at   TIMESTAMPTZ NOT NULL,
  calibrated_by   TEXT,
  next_due_at     TIMESTAMPTZ,
  notes           TEXT,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

-- ─── Indexes ──────────────────────────────────────────────────────────────────

CREATE INDEX idx_users_tenant    ON users(tenant_id);
CREATE INDEX idx_users_email     ON users(email);
CREATE INDEX idx_devices_tenant  ON devices(tenant_id);
CREATE INDEX idx_alarms_tenant   ON alarms(tenant_id);
CREATE INDEX idx_alarms_state    ON alarms(state);
CREATE INDEX idx_alarms_tag      ON alarms(tag_id);
CREATE INDEX idx_anomalies_tenant ON anomalies(tenant_id);
CREATE INDEX idx_anomalies_tag   ON anomalies(tag_id);
CREATE INDEX idx_tag_setpoints   ON tag_setpoints(tenant_id, tag_id);

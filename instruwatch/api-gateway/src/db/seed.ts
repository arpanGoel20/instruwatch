/**
 * Development seed script
 * Run: npx tsx src/db/seed.ts
 *
 * Creates:
 *   - 1 demo tenant (Plant Alpha)
 *   - 4 demo users (one per role)
 *   - 2 demo devices
 *   - 4 demo tag configs with setpoints
 */

import 'dotenv/config';
import { Pool } from 'pg';
import bcrypt from 'bcryptjs';

const pool = new Pool({ connectionString: process.env.POSTGRES_URL });

let DEMO_PASSWORD: string;

async function initPassword() {
  DEMO_PASSWORD = await bcrypt.hash('instruwatch123', 10);
}

async function waitForDatabase(retries = 12, delayMs = 2500) {
  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      await pool.query('SELECT 1');
      return;
    } catch (err) {
      console.warn(`Postgres unavailable, retrying (${attempt}/${retries})...`);
      if (attempt === retries) {
        throw new Error('Unable to connect to Postgres after multiple attempts');
      }
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

export async function seed() {
  await waitForDatabase();
  await initPassword();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Tenant
    const tenant = await client.query(
      `INSERT INTO tenants (name, slug)
       VALUES ('Plant Alpha', 'plant-alpha')
       ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`
    );
    const tenantId = tenant.rows[0].id;
    console.log(`✓ Tenant: ${tenantId}`);

    // Users
    const users = [
      { name: 'Alice Operator',    email: 'operator@plant.com',   role: 'operator' },
      { name: 'Bob Engineer',      email: 'engineer@plant.com',   role: 'engineer' },
      { name: 'Carol Manager',     email: 'manager@plant.com',    role: 'manager' },
      { name: 'Dave Integrator',   email: 'integrator@plant.com', role: 'integrator' },
    ];
    for (const u of users) {
      await client.query(
        `INSERT INTO users (tenant_id, name, email, password, role)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (email) DO NOTHING`,
        [tenantId, u.name, u.email, DEMO_PASSWORD, u.role]
      );
    }
    console.log(`✓ Users: ${users.map((u) => u.email).join(', ')}`);

    // Devices
    const plc = await client.query(
      `INSERT INTO devices (tenant_id, name, type, protocol, address, health_status, health_score)
       VALUES ($1, 'Reactor PLC-01', 'PLC', 'modbus-tcp', '192.168.1.100', 'healthy', 98)
       ON CONFLICT DO NOTHING RETURNING id`
    );
    const transmitter = await client.query(
      `INSERT INTO devices (tenant_id, name, type, protocol, address, health_status, health_score)
       VALUES ($1, 'OPC-UA Server', 'DCS Interface', 'opc-ua', 'opc.tcp://192.168.1.101:4840', 'healthy', 95)
       ON CONFLICT DO NOTHING RETURNING id`
    );
    const plcId = plc.rows[0]?.id;
    const txId = transmitter.rows[0]?.id;
    console.log(`✓ Devices: ${[plcId, txId].filter(Boolean).join(', ')}`);

    if (plcId) {
      // Tag configs
      const tags = [
        { tagId: 'FIC-101', name: 'FIC-101', description: 'Feed Flow Controller', unit: 'm³/h', lo: 10, hi: 90, loLo: 5, hiHi: 100 },
        { tagId: 'PIC-201', name: 'PIC-201', description: 'Reactor Pressure',      unit: 'bar',  lo: 1,  hi: 8,  loLo: 0.5, hiHi: 10 },
        { tagId: 'TIC-301', name: 'TIC-301', description: 'Reactor Temperature',   unit: '°C',   lo: 50, hi: 180, loLo: 20, hiHi: 200 },
        { tagId: 'LIC-401', name: 'LIC-401', description: 'Reactor Level',         unit: '%',    lo: 10, hi: 90, loLo: 5,  hiHi: 95 },
      ];
      for (const t of tags) {
        await client.query(
          `INSERT INTO tag_configs (tenant_id, device_id, tag_id, name, description, unit)
           VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT DO NOTHING`,
          [tenantId, plcId, t.tagId, t.name, t.description, t.unit]
        );
        await client.query(
          `INSERT INTO tag_setpoints (tenant_id, tag_id, lo_lo, lo, hi, hi_hi, deadband)
           VALUES ($1, $2, $3, $4, $5, $6, 0.5) ON CONFLICT (tenant_id, tag_id) DO NOTHING`,
          [tenantId, t.tagId, t.loLo, t.lo, t.hi, t.hiHi]
        );
      }
      console.log(`✓ Tag configs + setpoints: ${tags.map((t) => t.tagId).join(', ')}`);
    }

    await client.query('COMMIT');
    console.log('\n✅ Seed complete');
    console.log('\nDemo credentials (password: instruwatch123):');
    users.forEach((u) => console.log(`  ${u.role.padEnd(12)} ${u.email}`));
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Seed failed:', err);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

if (require.main === module) {
  seed();
}

import 'dotenv/config';
import { Pool } from 'pg';
import bcrypt from 'bcryptjs';

const pool = new Pool({ connectionString: process.env.POSTGRES_URL });

async function createDemoUser() {
  const client = await pool.connect();
  try {
    // Create demo user
    const hashedPassword = await bcrypt.hash('instruwatch123', 10);

    await client.query(`
      INSERT INTO users (email, password_hash, role, tenant_id, name)
      VALUES ($1, $2, $3, $4, $5)
      ON CONFLICT (email) DO NOTHING
    `, ['operator@plant.com', hashedPassword, 'operator', 1, 'Demo Operator']);

    console.log('Demo user created successfully!');
    console.log('Email: operator@plant.com');
    console.log('Password: instruwatch123');

  } catch (error) {
    console.error('Error creating demo user:', error);
  } finally {
    client.release();
    await pool.end();
  }
}

createDemoUser();
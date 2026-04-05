/**
 * Seed demo user script - JavaScript version
 * Creates the demo user operator@plant.com with password instruwatch123
 */

const { Pool } = require('pg');
const bcrypt = require('bcryptjs');

// Database connection configuration
const pool = new Pool({
  host: 'localhost',
  port: 5432,
  database: 'instruwatch',
  user: 'instruwatch',
  password: 'instruwatch123'
});

async function seedDemoUser() {
  const client = await pool.connect();

  try {
    console.log('🔍 Checking database connection...');
    await client.query('SELECT 1');
    console.log('✅ Database connected successfully');

    // Check if tenant exists, create if not
    console.log('🔍 Checking for tenant...');
    let tenantResult = await client.query(
      'SELECT id FROM tenants WHERE slug = $1',
      ['plant-alpha']
    );

    let tenantId;
    if (tenantResult.rows.length === 0) {
      console.log('📝 Creating tenant "Plant Alpha"...');
      const tenantInsert = await client.query(
        `INSERT INTO tenants (name, slug)
         VALUES ('Plant Alpha', 'plant-alpha')
         RETURNING id`
      );
      tenantId = tenantInsert.rows[0].id;
      console.log(`✅ Tenant created with ID: ${tenantId}`);
    } else {
      tenantId = tenantResult.rows[0].id;
      console.log(`✅ Tenant already exists with ID: ${tenantId}`);
    }

    // Check if demo user exists
    console.log('🔍 Checking for demo user...');
    const userResult = await client.query(
      'SELECT id, email FROM users WHERE email = $1',
      ['operator@plant.com']
    );

    if (userResult.rows.length > 0) {
      console.log(`✅ Demo user already exists: ${userResult.rows[0].email}`);
      console.log('🎉 Login should work with: operator@plant.com / instruwatch123');
      return;
    }

    // Create demo user
    console.log('📝 Creating demo user...');
    const hashedPassword = await bcrypt.hash('instruwatch123', 10);

    await client.query(
      `INSERT INTO users (tenant_id, name, email, password, role)
       VALUES ($1, $2, $3, $4, $5)`,
      [tenantId, 'Alice Operator', 'operator@plant.com', hashedPassword, 'operator']
    );

    console.log('✅ Demo user created successfully');

    // Verify user was created
    console.log('🔍 Verifying user creation...');
    const verifyResult = await client.query(
      'SELECT id, name, email, role FROM users WHERE email = $1',
      ['operator@plant.com']
    );

    if (verifyResult.rows.length > 0) {
      const user = verifyResult.rows[0];
      console.log(`✅ User verified: ${user.name} (${user.email}) - Role: ${user.role}`);
      console.log('🎉 Login should now work with: operator@plant.com / instruwatch123');
    } else {
      console.log('❌ User verification failed');
    }

  } catch (error) {
    console.error('❌ Error seeding demo user:', error.message);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

seedDemoUser();
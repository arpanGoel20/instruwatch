const { Pool } = require('pg');

async function checkUsers() {
  const pool = new Pool({
    connectionString: 'postgresql://instruwatch:instruwatch123@localhost:5432/instruwatch'
  });

  try {
    const result = await pool.query('SELECT id, name, email, role FROM users');
    console.log('Users in database:');
    result.rows.forEach(user => {
      console.log(`- ${user.name} (${user.email}) - ${user.role}`);
    });

    if (result.rows.length === 0) {
      console.log('No users found. Attempting to insert demo user...');

      // First check if tenant exists
      const tenantResult = await pool.query('SELECT id FROM tenants WHERE slug = $1', ['plant-alpha']);
      let tenantId;

      if (tenantResult.rows.length === 0) {
        // Insert tenant
        const tenantInsert = await pool.query(
          'INSERT INTO tenants (name, slug) VALUES ($1, $2) RETURNING id',
          ['Plant Alpha', 'plant-alpha']
        );
        tenantId = tenantInsert.rows[0].id;
        console.log('Created tenant with ID:', tenantId);
      } else {
        tenantId = tenantResult.rows[0].id;
        console.log('Found existing tenant with ID:', tenantId);
      }

      // Insert user
      const bcrypt = require('bcryptjs');
      const hashedPassword = await bcrypt.hash('instruwatch123', 10);

      await pool.query(
        'INSERT INTO users (tenant_id, name, email, password, role) VALUES ($1, $2, $3, $4, $5)',
        [tenantId, 'Alice Operator', 'operator@plant.com', hashedPassword, 'operator']
      );

      console.log('Demo user inserted successfully!');
    }
  } catch (error) {
    console.error('Error:', error.message);
  } finally {
    await pool.end();
  }
}

checkUsers();
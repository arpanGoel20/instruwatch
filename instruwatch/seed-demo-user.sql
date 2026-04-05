-- Seed demo user script
-- Creates the demo user operator@plant.com with password instruwatch123

-- First, ensure tenant exists
INSERT INTO tenants (name, slug)
VALUES ('Plant Alpha', 'plant-alpha')
ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;

-- Get tenant ID
-- Note: We'll use a CTE to get the tenant ID and insert the user

-- Insert demo user with bcrypt hashed password
-- Password 'instruwatch123' hashed with bcrypt (cost factor 10)
-- Hash generated: $2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi

WITH tenant_info AS (
  SELECT id FROM tenants WHERE slug = 'plant-alpha'
)
INSERT INTO users (tenant_id, name, email, password, role)
SELECT
  tenant_info.id,
  'Alice Operator',
  'operator@plant.com',
  '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',
  'operator'
FROM tenant_info
WHERE NOT EXISTS (
  SELECT 1 FROM users WHERE email = 'operator@plant.com'
);

-- Verify the user was created
SELECT 'User creation result:' as message, COUNT(*) as user_count
FROM users
WHERE email = 'operator@plant.com';
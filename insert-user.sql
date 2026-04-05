-- Insert demo user for testing
-- Password hash for 'instruwatch123' (generated with bcrypt, cost=10)
INSERT INTO users (tenant_id, name, email, password, role)
VALUES (
  (SELECT id FROM tenants WHERE slug = 'plant-alpha' LIMIT 1),
  'Alice Operator',
  'operator@plant.com',
  '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', -- bcrypt hash for 'instruwatch123'
  'operator'
) ON CONFLICT (email) DO NOTHING;
import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requireRole } from '../middleware/auth';
import { pool } from '../config';

export const devicesRoutes = Router();
devicesRoutes.use(authenticate);

// GET /devices
devicesRoutes.get('/', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT d.*,
              COUNT(tc.id)::int AS tag_count
       FROM devices d
       LEFT JOIN tag_configs tc ON tc.device_id = d.id
       WHERE d.tenant_id = $1
       GROUP BY d.id
       ORDER BY d.name`,
      [req.user!.tenantId]
    );
    res.json({ data: result.rows });
  } catch {
    res.status(500).json({ error: 'Failed to fetch devices', code: 'INTERNAL_ERROR' });
  }
});

// GET /devices/:id
devicesRoutes.get('/:id', async (req, res) => {
  try {
    const device = await pool.query(
      'SELECT * FROM devices WHERE id = $1 AND tenant_id = $2',
      [req.params.id, req.user!.tenantId]
    );
    if (!device.rows[0]) {
      return res.status(404).json({ error: 'Device not found', code: 'NOT_FOUND' });
    }
    const tags = await pool.query(
      'SELECT * FROM tag_configs WHERE device_id = $1 ORDER BY name',
      [req.params.id]
    );
    const calibrations = await pool.query(
      'SELECT * FROM calibration_records WHERE device_id = $1 ORDER BY calibrated_at DESC LIMIT 10',
      [req.params.id]
    );
    res.json({
      data: {
        ...device.rows[0],
        tags: tags.rows,
        calibrationHistory: calibrations.rows,
      },
    });
  } catch {
    res.status(500).json({ error: 'Failed to fetch device', code: 'INTERNAL_ERROR' });
  }
});

// POST /devices — register a new device (integrator only)
devicesRoutes.post('/', requireRole('integrator'), async (req, res) => {
  const schema = z.object({
    name: z.string().min(1),
    type: z.string().min(1),
    protocol: z.enum(['modbus-tcp', 'opc-ua', 'hart', '4-20ma', 'profibus', 'dnp3']),
    address: z.string().min(1),
    config: z.record(z.unknown()).optional(),
  });
  const parse = schema.safeParse(req.body);
  if (!parse.success) {
    return res.status(400).json({ error: 'Invalid device data', code: 'VALIDATION_ERROR', details: parse.error.flatten() });
  }
  try {
    const result = await pool.query(
      `INSERT INTO devices (tenant_id, name, type, protocol, address, config)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [req.user!.tenantId, parse.data.name, parse.data.type, parse.data.protocol, parse.data.address, parse.data.config ?? {}]
    );
    res.status(201).json({ data: result.rows[0] });
  } catch {
    res.status(500).json({ error: 'Failed to create device', code: 'INTERNAL_ERROR' });
  }
});

// PATCH /devices/:id/health — called by edge agent heartbeat
devicesRoutes.patch('/:id/health', async (req, res) => {
  const schema = z.object({
    healthStatus: z.enum(['healthy', 'degraded', 'offline']),
    healthScore: z.number().min(0).max(100),
  });
  const parse = schema.safeParse(req.body);
  if (!parse.success) return res.status(400).json({ error: 'Invalid health data' });
  try {
    const result = await pool.query(
      `UPDATE devices SET health_status = $1, health_score = $2, last_seen = NOW()
       WHERE id = $3 AND tenant_id = $4 RETURNING *`,
      [parse.data.healthStatus, parse.data.healthScore, req.params.id, req.user!.tenantId]
    );
    res.json({ data: result.rows[0] });
  } catch {
    res.status(500).json({ error: 'Failed to update device health', code: 'INTERNAL_ERROR' });
  }
});

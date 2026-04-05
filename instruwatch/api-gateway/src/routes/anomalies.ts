import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import { pool } from '../config';

export const anomaliesRoutes = Router();
anomaliesRoutes.use(authenticate);

// GET /anomalies — list detected anomalies for the tenant
anomaliesRoutes.get('/', async (req, res) => {
  const { severity, limit = '50', acknowledged } = req.query;

  const conditions = ['tenant_id = $1'];
  const params: (string | number | boolean)[] = [req.user!.tenantId];
  let idx = 2;

  if (severity) {
    conditions.push(`severity = $${idx++}`);
    params.push(severity as string);
  }
  if (acknowledged !== undefined) {
    conditions.push(`acknowledged = $${idx++}`);
    params.push(acknowledged === 'true');
  }

  try {
    const result = await pool.query(
      `SELECT * FROM anomalies
       WHERE ${conditions.join(' AND ')}
       ORDER BY detected_at DESC
       LIMIT $${idx}`,
      [...params, Number(limit)]
    );
    res.json({ data: result.rows });
  } catch {
    res.status(500).json({ error: 'Failed to fetch anomalies', code: 'INTERNAL_ERROR' });
  }
});

// POST /anomalies/:id/acknowledge
anomaliesRoutes.post('/:id/acknowledge', async (req, res) => {
  try {
    const result = await pool.query(
      `UPDATE anomalies SET acknowledged = true
       WHERE id = $1 AND tenant_id = $2 RETURNING *`,
      [req.params.id, req.user!.tenantId]
    );
    if (!result.rows[0]) {
      return res.status(404).json({ error: 'Anomaly not found', code: 'NOT_FOUND' });
    }
    res.json({ data: result.rows[0] });
  } catch {
    res.status(500).json({ error: 'Failed to acknowledge anomaly', code: 'INTERNAL_ERROR' });
  }
});

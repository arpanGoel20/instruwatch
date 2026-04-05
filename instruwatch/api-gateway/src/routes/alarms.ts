import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requireRole } from '../middleware/auth';
import { pool } from '../config';

export const alarmsRoutes = Router();
alarmsRoutes.use(authenticate);

// GET /alarms
alarmsRoutes.get('/', async (req, res) => {
  const { state, priority, limit = '100', offset = '0' } = req.query;

  const conditions = ['tenant_id = $1'];
  const params: (string | number)[] = [req.user!.tenantId];
  let idx = 2;

  if (state) { conditions.push(`state = $${idx++}`); params.push(state as string); }
  if (priority) { conditions.push(`priority = $${idx++}`); params.push(Number(priority)); }

  try {
    const result = await pool.query(
      `SELECT * FROM alarms WHERE ${conditions.join(' AND ')}
       ORDER BY triggered_at DESC LIMIT $${idx} OFFSET $${idx + 1}`,
      [...params, Number(limit), Number(offset)]
    );
    const count = await pool.query(
      `SELECT COUNT(*) FROM alarms WHERE ${conditions.join(' AND ')}`,
      params
    );
    res.json({ data: result.rows, meta: { total: parseInt(count.rows[0].count) } });
  } catch {
    res.status(500).json({ error: 'Failed to fetch alarms', code: 'INTERNAL_ERROR' });
  }
});

// POST /alarms/:id/acknowledge
alarmsRoutes.post('/:id/acknowledge', async (req, res) => {
  const { comment } = req.body;
  try {
    const result = await pool.query(
      `UPDATE alarms
         SET state = 'acknowledged', acknowledged_at = NOW(),
             acknowledged_by = $1, ack_comment = $2
       WHERE id = $3 AND tenant_id = $4 AND state = 'active'
       RETURNING *`,
      [req.user!.userId, comment ?? null, req.params.id, req.user!.tenantId]
    );
    if (!result.rows[0]) {
      return res.status(404).json({ error: 'Alarm not found or not active', code: 'NOT_FOUND' });
    }
    res.json({ data: result.rows[0] });
  } catch {
    res.status(500).json({ error: 'Failed to acknowledge alarm', code: 'INTERNAL_ERROR' });
  }
});

// POST /alarms/:id/shelve (engineer+ only)
alarmsRoutes.post('/:id/shelve', requireRole('engineer'), async (req, res) => {
  const schema = z.object({ durationMinutes: z.number().min(1).max(1440) });
  const parse = schema.safeParse(req.body);
  if (!parse.success) {
    return res.status(400).json({ error: 'Invalid duration', code: 'VALIDATION_ERROR' });
  }
  try {
    const result = await pool.query(
      `UPDATE alarms
         SET state = 'shelved',
             shelved_until = NOW() + ($1 || ' minutes')::interval,
             shelved_by = $2
       WHERE id = $3 AND tenant_id = $4
       RETURNING *`,
      [parse.data.durationMinutes, req.user!.userId, req.params.id, req.user!.tenantId]
    );
    if (!result.rows[0]) {
      return res.status(404).json({ error: 'Alarm not found', code: 'NOT_FOUND' });
    }
    res.json({ data: result.rows[0] });
  } catch {
    res.status(500).json({ error: 'Failed to shelve alarm', code: 'INTERNAL_ERROR' });
  }
});

// GET /alarms/stats — summary counts by state and priority
alarmsRoutes.get('/stats', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT state, priority, COUNT(*) as count
       FROM alarms WHERE tenant_id = $1
       GROUP BY state, priority ORDER BY priority`,
      [req.user!.tenantId]
    );
    res.json({ data: result.rows });
  } catch {
    res.status(500).json({ error: 'Failed to fetch alarm stats', code: 'INTERNAL_ERROR' });
  }
});

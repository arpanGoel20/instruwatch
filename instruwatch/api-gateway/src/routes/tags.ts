import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requireRole } from '../middleware/auth';
import { influxService } from '../services/influxdb';

export const tagsRoutes = Router();
tagsRoutes.use(authenticate);

// GET /tags — list all tags for the tenant (latest value)
tagsRoutes.get('/', async (req, res) => {
  try {
    const { deviceId } = req.query;
    const tags = await influxService.getLatestTagValues({
      tenantId: req.user!.tenantId,
      deviceId: deviceId as string | undefined,
    });
    res.json({ data: tags });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch tags', code: 'INTERNAL_ERROR' });
  }
});

// GET /tags/:tagId — single tag latest value
tagsRoutes.get('/:tagId', async (req, res) => {
  try {
    const tag = await influxService.getTagValue(req.params.tagId, req.user!.tenantId);
    if (!tag) return res.status(404).json({ error: 'Tag not found', code: 'NOT_FOUND' });
    res.json({ data: tag });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch tag', code: 'INTERNAL_ERROR' });
  }
});

// GET /tags/:tagId/history — historical data with downsampling
const historyQuerySchema = z.object({
  from: z.string().datetime(),
  to: z.string().datetime(),
  resolution: z.enum(['10s', '30s', '1m', '5m', '15m', '1h', '6h', '1d']).default('1m'),
});

tagsRoutes.get('/:tagId/history', async (req, res) => {
  const parse = historyQuerySchema.safeParse(req.query);
  if (!parse.success) {
    return res.status(400).json({ error: 'Invalid query params', code: 'VALIDATION_ERROR', details: parse.error.flatten() });
  }
  try {
    const history = await influxService.getTagHistory({
      tagId: req.params.tagId,
      tenantId: req.user!.tenantId,
      ...parse.data,
    });
    res.json({ data: history });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch history', code: 'INTERNAL_ERROR' });
  }
});

// PUT /tags/:tagId/setpoints — update alarm setpoints (engineer+ only)
tagsRoutes.put('/:tagId/setpoints', requireRole('engineer'), async (req, res) => {
  const schema = z.object({
    loLo: z.number().optional(),
    lo: z.number().optional(),
    hi: z.number().optional(),
    hiHi: z.number().optional(),
  });
  const parse = schema.safeParse(req.body);
  if (!parse.success) {
    return res.status(400).json({ error: 'Invalid setpoints', code: 'VALIDATION_ERROR' });
  }
  // TODO: persist to postgres tags config table
  res.json({ data: { tagId: req.params.tagId, ...parse.data } });
});

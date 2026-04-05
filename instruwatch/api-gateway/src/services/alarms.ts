import { pool } from './postgres';
import { broadcastToTenant } from '../websocket/handler';
import redisClient from './redis';
import type { Tag, Alarm } from '../../src/types';
import { logger } from '../config';

type AlarmCondition = 'hiHi' | 'hi' | 'lo' | 'loLo' | 'normal';

/**
 * Evaluates a tag value against its configured setpoints.
 * Follows ISA-18.2: alarms are stateful — an alarm raised stays active
 * until the value returns past the setpoint (with deadband).
 */
export async function evaluateAlarmSetpoints(tenantId: string, tag: Tag) {
  // Load setpoint config from Postgres (cached in Redis)
  const cacheKey = `setpoints:${tenantId}:${tag.id}`;
  let config: SetpointConfig | null = null;

  const cached = await redisClient.get(cacheKey);
  if (cached) {
    config = JSON.parse(cached);
  } else {
    const row = await pool.query(
      'SELECT * FROM tag_setpoints WHERE tenant_id = $1 AND tag_id = $2',
      [tenantId, tag.id]
    );
    config = row.rows[0] ?? null;
    if (config) await redisClient.setex(cacheKey, 60, JSON.stringify(config));
  }

  if (!config || tag.value === null) return;

  const condition = getAlarmCondition(tag.value, config);

  // Get current alarm state from Redis
  const stateKey = `alarm-state:${tenantId}:${tag.id}`;
  const currentCondition = (await redisClient.get(stateKey)) as AlarmCondition | null;

  if (condition === currentCondition) return; // No state change

  await redisClient.set(stateKey, condition);

  if (condition === 'normal') {
    // Clear any active alarm for this tag
    await clearActiveAlarm(tenantId, tag);
    return;
  }

  // Raise a new alarm
  const alarm = await createAlarm(tenantId, tag, condition, config);
  if (alarm) {
    broadcastToTenant(tenantId, 'alarm:new', alarm);
  }
}

function getAlarmCondition(value: number, config: SetpointConfig): AlarmCondition {
  const deadband = config.deadband ?? 0;
  if (config.hiHi !== undefined && value >= config.hiHi - deadband) return 'hiHi';
  if (config.hi !== undefined && value >= config.hi - deadband) return 'hi';
  if (config.loLo !== undefined && value <= config.loLo + deadband) return 'loLo';
  if (config.lo !== undefined && value <= config.lo + deadband) return 'lo';
  return 'normal';
}

const CONDITION_PRIORITY: Record<AlarmCondition, number> = {
  hiHi: 1, loLo: 1,
  hi: 2, lo: 2,
  normal: 4,
};

const CONDITION_DESCRIPTIONS: Record<AlarmCondition, string> = {
  hiHi: 'Value exceeded high-high limit',
  hi: 'Value exceeded high limit',
  lo: 'Value fell below low limit',
  loLo: 'Value fell below low-low limit',
  normal: '',
};

async function createAlarm(
  tenantId: string,
  tag: Tag,
  condition: AlarmCondition,
  config: SetpointConfig
): Promise<Alarm | null> {
  try {
    const setpointMap: Record<AlarmCondition, number | undefined> = {
      hiHi: config.hiHi,
      hi: config.hi,
      lo: config.lo,
      loLo: config.loLo,
      normal: undefined,
    };

    const result = await pool.query<Alarm>(
      `INSERT INTO alarms
         (tenant_id, tag_id, tag_name, description, priority, state, triggered_at, value, setpoint, unit)
       VALUES ($1, $2, $3, $4, $5, 'active', NOW(), $6, $7, $8)
       ON CONFLICT (tenant_id, tag_id, state)
         WHERE state = 'active'
         DO NOTHING
       RETURNING *`,
      [
        tenantId,
        tag.id,
        tag.name,
        CONDITION_DESCRIPTIONS[condition],
        CONDITION_PRIORITY[condition],
        tag.value,
        setpointMap[condition],
        tag.unit,
      ]
    );
    return result.rows[0] ?? null;
  } catch (err) {
    logger.error('Failed to create alarm', err);
    return null;
  }
}

async function clearActiveAlarm(tenantId: string, tag: Tag) {
  try {
    const result = await pool.query<Alarm>(
      `UPDATE alarms
         SET state = 'cleared', cleared_at = NOW()
       WHERE tenant_id = $1 AND tag_id = $2 AND state = 'active'
       RETURNING *`,
      [tenantId, tag.id]
    );
    for (const alarm of result.rows) {
      broadcastToTenant(tenantId, 'alarm:updated', alarm);
    }
  } catch (err) {
    logger.error('Failed to clear alarm', err);
  }
}

interface SetpointConfig {
  loLo?: number;
  lo?: number;
  hi?: number;
  hiHi?: number;
  deadband?: number;
}

import winston from 'winston';
import { Pool } from 'pg';
import Redis from 'ioredis';

export const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp({ format: 'HH:mm:ss' }),
    winston.format.colorize(),
    winston.format.printf(({ timestamp, level, message, ...meta }) => {
      const extras = Object.keys(meta).length ? ' ' + JSON.stringify(meta) : '';
      return `${timestamp} [${level}] ${message}${extras}`;
    })
  ),
  transports: [new winston.transports.Console()],
});

export const pool = new Pool({
  connectionString: process.env.POSTGRES_URL || 'postgresql://instruwatch:instruwatch123@localhost:5432/instruwatch',
  max: 20,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
});

pool.on('error', (err) => logger.error('Postgres pool error', { err: err.message }));

export const redisClient = new Redis(
  process.env.REDIS_URL || 'redis://localhost:6379',
  { lazyConnect: true, enableReadyCheck: true }
);

redisClient.on('connect', () => logger.info('Redis connected'));
redisClient.on('error', (err) => logger.error('Redis error', { err: err.message }));

redisClient.connect().catch((err) =>
  logger.error('Redis initial connect failed', { err: err.message })
);

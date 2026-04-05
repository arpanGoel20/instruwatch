import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import type { TagReading } from '../index';
import { logger } from '../config';

/**
 * SQLite-backed local buffer for edge data.
 * When the MQTT connection drops, readings are written here.
 * When MQTT reconnects, the MqttPublisher drains the buffer in order.
 */
export class LocalBuffer {
  private db: Database.Database;

  constructor(dbPath: string) {
    // Ensure data directory exists
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });

    this.db = new Database(dbPath);
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('synchronous = NORMAL');
    this.initSchema();
  }

  private initSchema() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS buffered_readings (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        tag_id      TEXT NOT NULL,
        tag_name    TEXT NOT NULL,
        device_id   TEXT NOT NULL,
        value       REAL NOT NULL,
        unit        TEXT,
        quality     TEXT DEFAULT 'good',
        timestamp   TEXT NOT NULL,
        buffered_at TEXT DEFAULT (datetime('now'))
      );
      CREATE INDEX IF NOT EXISTS idx_buffered_at ON buffered_readings(buffered_at);
    `);
    logger.info(`Local buffer initialized at ${this.db.name}`);
  }

  write(reading: TagReading) {
    const stmt = this.db.prepare(`
      INSERT INTO buffered_readings (tag_id, tag_name, device_id, value, unit, quality, timestamp)
      VALUES (@tagId, @tagName, @deviceId, @value, @unit, @quality, @timestamp)
    `);
    stmt.run(reading);
  }

  writeBatch(readings: TagReading[]) {
    const insert = this.db.transaction((items: TagReading[]) => {
      const stmt = this.db.prepare(`
        INSERT INTO buffered_readings (tag_id, tag_name, device_id, value, unit, quality, timestamp)
        VALUES (@tagId, @tagName, @deviceId, @value, @unit, @quality, @timestamp)
      `);
      for (const item of items) stmt.run(item);
    });
    insert(readings);
  }

  /**
   * Drain up to `batchSize` oldest buffered readings.
   * Call this after MQTT reconnects.
   */
  drain(batchSize = 100): TagReading[] {
    const rows = this.db
      .prepare(`SELECT * FROM buffered_readings ORDER BY id ASC LIMIT ?`)
      .all(batchSize) as Array<TagReading & { id: number }>;

    if (rows.length === 0) return [];

    // Delete the rows we just read
    const ids = rows.map((r) => r.id);
    this.db
      .prepare(`DELETE FROM buffered_readings WHERE id IN (${ids.map(() => '?').join(',')})`)
      .run(...ids);

    return rows.map(({ id: _id, ...reading }) => reading as TagReading);
  }

  count(): number {
    const row = this.db.prepare('SELECT COUNT(*) as n FROM buffered_readings').get() as { n: number };
    return row.n;
  }

  close() {
    this.db.close();
  }
}

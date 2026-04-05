import { InfluxDB, Point, QueryApi, WriteApi } from '@influxdata/influxdb-client';
import type { Tag, TagHistory, TagHistoryPoint } from '../../src/types';

const INFLUX_URL = process.env.INFLUX_URL || 'http://localhost:8086';
const INFLUX_TOKEN = process.env.INFLUX_TOKEN || '';
const INFLUX_ORG = process.env.INFLUX_ORG || 'instruwatch';
const INFLUX_BUCKET = process.env.INFLUX_BUCKET || 'tags';

class InfluxService {
  private client: InfluxDB;
  private queryApi: QueryApi;
  private writeApi: WriteApi;

  constructor() {
    this.client = new InfluxDB({ url: INFLUX_URL, token: INFLUX_TOKEN });
    this.queryApi = this.client.getQueryApi(INFLUX_ORG);
    this.writeApi = this.client.getWriteApi(INFLUX_ORG, INFLUX_BUCKET, 'ms');
  }

  // ─── Write ──────────────────────────────────────────────────────────────

  async writeTagValue(params: {
    tagId: string;
    tagName: string;
    deviceId: string;
    tenantId: string;
    value: number;
    quality: 'good' | 'bad' | 'uncertain';
    timestamp?: Date;
  }): Promise<void> {
    const point = new Point('tag_value')
      .tag('tag_id', params.tagId)
      .tag('tag_name', params.tagName)
      .tag('device_id', params.deviceId)
      .tag('tenant_id', params.tenantId)
      .tag('quality', params.quality)
      .floatField('value', params.value)
      .timestamp(params.timestamp ?? new Date());

    this.writeApi.writePoint(point);
    await this.writeApi.flush();
  }

  // ─── Read latest values ────────────────────────────────────────────────

  async getLatestTagValues(params: {
    tenantId: string;
    deviceId?: string;
  }): Promise<Tag[]> {
    const deviceFilter = params.deviceId
      ? `|> filter(fn: (r) => r["device_id"] == "${params.deviceId}")`
      : '';

    const query = `
      from(bucket: "${INFLUX_BUCKET}")
        |> range(start: -1h)
        |> filter(fn: (r) => r["_measurement"] == "tag_value")
        |> filter(fn: (r) => r["tenant_id"] == "${params.tenantId}")
        ${deviceFilter}
        |> filter(fn: (r) => r["_field"] == "value")
        |> last()
        |> pivot(rowKey: ["_time"], columnKey: ["_field"], valueColumn: "_value")
    `;

    const tags: Tag[] = [];
    await this.queryApi.collectRows(query, (values: string[], tableMeta) => {
      const row: Record<string, string> = {};
      tableMeta.columns.forEach((col, index) => {
        row[col.label] = values[index] || '';
      });
      tags.push(this.rowToTag(row));
    });
    return tags;
  }

  async getTagValue(tagId: string, tenantId: string): Promise<Tag | null> {
    const query = `
      from(bucket: "${INFLUX_BUCKET}")
        |> range(start: -1h)
        |> filter(fn: (r) => r["_measurement"] == "tag_value")
        |> filter(fn: (r) => r["tenant_id"] == "${tenantId}")
        |> filter(fn: (r) => r["tag_id"] == "${tagId}")
        |> filter(fn: (r) => r["_field"] == "value")
        |> last()
    `;

    const rows: Tag[] = [];
    await this.queryApi.collectRows(query, (values: string[], tableMeta) => {
      const row: Record<string, string> = {};
      tableMeta.columns.forEach((col, index) => {
        row[col.label] = values[index] || '';
      });
      rows.push(this.rowToTag(row));
    });
    return rows[0] ?? null;
  }

  // ─── Read historical trend ─────────────────────────────────────────────

  async getTagHistory(params: {
    tagId: string;
    tenantId: string;
    from: string;
    to: string;
    resolution: string;
  }): Promise<TagHistory> {
    const query = `
      from(bucket: "${INFLUX_BUCKET}")
        |> range(start: ${params.from}, stop: ${params.to})
        |> filter(fn: (r) => r["_measurement"] == "tag_value")
        |> filter(fn: (r) => r["tenant_id"] == "${params.tenantId}")
        |> filter(fn: (r) => r["tag_id"] == "${params.tagId}")
        |> filter(fn: (r) => r["_field"] == "value")
        |> aggregateWindow(every: ${params.resolution}, fn: mean, createEmpty: false)
        |> sort(columns: ["_time"])
    `;

    const points: TagHistoryPoint[] = [];
    await this.queryApi.collectRows(query, (values: string[], tableMeta) => {
      const row: Record<string, string> = {};
      tableMeta.columns.forEach((col, index) => {
        row[col.label] = values[index] || '';
      });
      points.push({
        timestamp: row['_time'],
        value: parseFloat(row['_value']),
        quality: (row['quality'] as TagHistoryPoint['quality']) ?? 'good',
      });
    });

    return { tagId: params.tagId, resolution: params.resolution, points };
  }

  // ─── Internal helpers ──────────────────────────────────────────────────

  private rowToTag(row: Record<string, string>): Tag {
    const value = parseFloat(row['_value'] ?? row['value']);
    return {
      id: row['tag_id'],
      name: row['tag_name'] ?? row['tag_id'],
      description: row['description'] ?? '',
      unit: row['unit'] ?? '',
      value: isNaN(value) ? null : value,
      quality: (row['quality'] as Tag['quality']) ?? 'good',
      status: 'normal',  // Evaluated against setpoints in alarm service
      timestamp: row['_time'],
      deviceId: row['device_id'],
    };
  }
}

export const influxService = new InfluxService();

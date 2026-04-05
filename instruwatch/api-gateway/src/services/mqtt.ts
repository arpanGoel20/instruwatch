import mqtt, { MqttClient } from 'mqtt';
import { influxService } from './influxdb';
import { broadcastToTenant } from '../websocket/handler';
import { evaluateAlarmSetpoints } from './alarms';
import { logger } from '../config';

/**
 * Topic structure:
 *   instruwatch/{tenantId}/{siteId}/tags/{tagId}   — tag value updates
 *   instruwatch/{tenantId}/{siteId}/devices/{deviceId}/status — device health
 */
const TOPIC_TAGS = 'instruwatch/+/+/tags/+';
const TOPIC_DEVICES = 'instruwatch/+/+/devices/+/status';

interface TagPayload {
  tagId: string;
  tagName: string;
  deviceId: string;
  value: number;
  unit: string;
  quality: 'good' | 'bad' | 'uncertain';
  timestamp: string;
}

interface DeviceStatusPayload {
  deviceId: string;
  healthStatus: 'healthy' | 'degraded' | 'offline';
  healthScore: number;
  lastSeen: string;
  diagnostics?: Record<string, unknown>;
}

class MqttService {
  private client: MqttClient | null = null;

  connect() {
    const url = process.env.MQTT_URL || 'mqtt://localhost:1883';
    const options = {
      clientId: `api-gateway-${process.pid}`,
      username: process.env.MQTT_USERNAME,
      password: process.env.MQTT_PASSWORD,
      reconnectPeriod: 3000,
      connectTimeout: 10_000,
    };

    this.client = mqtt.connect(url, options);

    this.client.on('connect', () => {
      logger.info('MQTT connected to broker');
      this.client!.subscribe([TOPIC_TAGS, TOPIC_DEVICES], (err) => {
        if (err) logger.error('MQTT subscribe error', err);
        else logger.info('MQTT subscribed to tag + device topics');
      });
    });

    this.client.on('message', async (topic, message) => {
      try {
        await this.handleMessage(topic, message.toString());
      } catch (err) {
        logger.error(`MQTT message handler error on topic ${topic}`, err);
      }
    });

    this.client.on('error', (err) => logger.error('MQTT error', err));
    this.client.on('offline', () => logger.warn('MQTT client offline'));
    this.client.on('reconnect', () => logger.info('MQTT reconnecting...'));
  }

  private async handleMessage(topic: string, raw: string) {
    const parts = topic.split('/');
    // instruwatch / tenantId / siteId / type / ...
    const tenantId = parts[1];
    const messageType = parts[3];

    const payload = JSON.parse(raw);

    if (messageType === 'tags') {
      await this.handleTagUpdate(tenantId, payload as TagPayload);
    } else if (messageType === 'devices') {
      await this.handleDeviceStatus(tenantId, payload as DeviceStatusPayload);
    }
  }

  private async handleTagUpdate(tenantId: string, payload: TagPayload) {
    // 1. Persist to InfluxDB
    await influxService.writeTagValue({
      tagId: payload.tagId,
      tagName: payload.tagName,
      deviceId: payload.deviceId,
      tenantId,
      value: payload.value,
      quality: payload.quality,
      timestamp: new Date(payload.timestamp),
    });

    // 2. Evaluate alarm setpoints — may generate new alarms
    const tag = await influxService.getTagValue(payload.tagId, tenantId);
    if (tag) {
      await evaluateAlarmSetpoints(tenantId, tag);
    }

    // 3. Broadcast live update to connected WebSocket clients
    broadcastToTenant(tenantId, 'tag:update', {
      ...payload,
      status: tag?.status ?? 'normal',
    });
  }

  private async handleDeviceStatus(tenantId: string, payload: DeviceStatusPayload) {
    // Broadcast device health update to connected clients
    broadcastToTenant(tenantId, 'device:status', payload);
  }

  disconnect() {
    this.client?.end();
  }
}

export const mqttService = new MqttService();

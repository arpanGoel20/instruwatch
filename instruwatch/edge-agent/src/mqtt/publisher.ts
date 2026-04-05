import mqtt, { MqttClient } from 'mqtt';
import type { TagReading } from '../index';
import type { LocalBuffer } from '../buffer/LocalBuffer';
import { logger } from '../config';

interface MqttPublisherOptions {
  buffer: LocalBuffer;
  siteId: string;
  tenantId: string;
}

export class MqttPublisher {
  private client: MqttClient | null = null;
  private isConnected = false;
  private options: MqttPublisherOptions;
  private drainTimer: ReturnType<typeof setInterval> | null = null;

  constructor(options: MqttPublisherOptions) {
    this.options = options;
  }

  async connect(): Promise<void> {
    const url = process.env.CLOUD_MQTT_URL || 'mqtt://localhost:1883';

    return new Promise((resolve) => {
      this.client = mqtt.connect(url, {
        clientId: `edge-${this.options.siteId}-${process.pid}`,
        username: process.env.CLOUD_MQTT_USERNAME,
        password: process.env.CLOUD_MQTT_PASSWORD,
        reconnectPeriod: 3000,
        will: {
          // Last-will message: notify cloud if edge agent drops unexpectedly
          topic: this.topicFor('status'),
          payload: JSON.stringify({ status: 'offline', siteId: this.options.siteId }),
          qos: 1,
          retain: true,
        },
      });

      this.client.on('connect', () => {
        this.isConnected = true;
        logger.info('MQTT publisher connected to cloud broker');

        // Publish online status
        this.client!.publish(
          this.topicFor('status'),
          JSON.stringify({ status: 'online', siteId: this.options.siteId }),
          { retain: true }
        );

        // Drain any buffered readings from offline period
        this.startBufferDrain();
        resolve();
      });

      this.client.on('offline', () => {
        this.isConnected = false;
        logger.warn('MQTT publisher offline — buffering readings locally');
        this.stopBufferDrain();
      });

      this.client.on('reconnect', () => {
        logger.info('MQTT publisher reconnecting…');
      });

      this.client.on('error', (err) => {
        logger.error('MQTT publisher error', err);
      });
    });
  }

  /**
   * Publish a tag reading. Falls back to local buffer when offline.
   */
  publish(reading: TagReading) {
    if (!this.isConnected || !this.client) {
      this.options.buffer.write(reading);
      return;
    }

    const topic = this.tagTopic(reading.tagId);
    const payload = JSON.stringify(reading);

    this.client.publish(topic, payload, { qos: 0 }, (err) => {
      if (err) {
        logger.warn(`Failed to publish ${reading.tagId} — buffering`, err);
        this.options.buffer.write(reading);
      }
    });
  }

  private startBufferDrain() {
    if (this.drainTimer) return;
    this.drainTimer = setInterval(async () => {
      const count = this.options.buffer.count();
      if (count === 0) return;

      logger.info(`Draining ${count} buffered readings…`);
      let batch: TagReading[];

      do {
        batch = this.options.buffer.drain(200);
        for (const reading of batch) {
          const topic = this.tagTopic(reading.tagId);
          this.client?.publish(topic, JSON.stringify(reading), { qos: 0 });
        }
        // Small delay to avoid flooding the broker
        await new Promise((r) => setTimeout(r, 50));
      } while (batch.length > 0 && this.isConnected);

      logger.info('Buffer drain complete');
    }, 5000);
  }

  private stopBufferDrain() {
    if (this.drainTimer) {
      clearInterval(this.drainTimer);
      this.drainTimer = null;
    }
  }

  private tagTopic(tagId: string): string {
    return `instruwatch/${this.options.tenantId}/${this.options.siteId}/tags/${tagId}`;
  }

  private topicFor(suffix: string): string {
    return `instruwatch/${this.options.tenantId}/${this.options.siteId}/${suffix}`;
  }

  disconnect() {
    this.stopBufferDrain();
    this.client?.end();
  }
}

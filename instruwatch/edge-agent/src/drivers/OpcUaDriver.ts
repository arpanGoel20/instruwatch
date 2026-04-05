import {
  OPCUAClient, MessageSecurityMode, SecurityPolicy,
  AttributeIds, ClientSubscription, TimestampsToReturn,
  ClientMonitoredItem, DataValue, resolveNodeId,
} from 'node-opcua';
import type { TagConfig, TagReading } from '../index';
import { logger } from '../config';

interface OpcUaDriverOptions {
  endpoint: string;
  tags: TagConfig[];
  onData: (reading: TagReading) => void;
  publishingIntervalMs?: number;
}

export class OpcUaDriver {
  private client: OPCUAClient;
  private options: OpcUaDriverOptions;

  constructor(options: OpcUaDriverOptions) {
    this.options = options;
    this.client = OPCUAClient.create({
      applicationName: 'InstruWatch-EdgeAgent',
      connectionStrategy: {
        initialDelay: 1000,
        maxDelay: 10_000,
        maxRetry: 999,         // Reconnect indefinitely
      },
      securityMode: MessageSecurityMode.None,
      securityPolicy: SecurityPolicy.None,
      endpointMustExist: false,
    });
  }

  async start() {
    const { endpoint, tags, publishingIntervalMs = 1000 } = this.options;

    try {
      await this.client.connect(endpoint);
      logger.info(`OPC-UA connected to ${endpoint}`);

      const session = await this.client.createSession();

      const subscription = await session.createSubscription2({
        requestedPublishingInterval: publishingIntervalMs,
        requestedMaxKeepAliveCount: 10,
        maxNotificationsPerPublish: 1000,
        publishingEnabled: true,
        priority: 10,
      });

      subscription.on('keepalive', () => {
        logger.debug('OPC-UA subscription keepalive');
      });

      // Monitor each configured tag node
      for (const tag of tags) {
        if (!tag.nodeId) continue;

        const monitoredItem = await subscription.monitor(
          {
            nodeId: resolveNodeId(tag.nodeId),
            attributeId: AttributeIds.Value,
          },
          {
            samplingInterval: tag.scanRateMs ?? publishingIntervalMs,
            discardOldest: true,
            queueSize: 10,
          },
          TimestampsToReturn.Both
        );

        monitoredItem.on('changed', (dataValue: DataValue) => {
          this.handleDataChange(tag, dataValue);
        });
      }

      logger.info(`OPC-UA monitoring ${tags.length} nodes`);
    } catch (err) {
      logger.error('OPC-UA start failed', err);
      setTimeout(() => this.start(), 5000);
    }
  }

  private handleDataChange(tag: TagConfig, dataValue: DataValue) {
    const value = dataValue.value?.value;
    if (value === null || value === undefined) return;

    const numericValue = typeof value === 'boolean' ? (value ? 1 : 0) : Number(value);
    if (isNaN(numericValue)) return;

    // Map OPC-UA status codes to quality
    const statusCode = dataValue.statusCode.value;
    const quality = statusCode === 0 ? 'good' : statusCode < 0x80000000 ? 'uncertain' : 'bad';

    const reading: TagReading = {
      tagId: tag.tagId,
      tagName: tag.tagName,
      deviceId: tag.deviceId,
      value: numericValue,
      unit: tag.unit,
      quality,
      timestamp: (dataValue.sourceTimestamp ?? new Date()).toISOString(),
    };

    this.options.onData(reading);
  }

  async stop() {
    await this.client.disconnect();
  }
}

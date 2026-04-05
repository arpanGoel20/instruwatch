import 'dotenv/config';
import { ModbusDriver } from './drivers/ModbusDriver';
import { OpcUaDriver } from './drivers/OpcUaDriver';
import { MqttPublisher } from './mqtt/publisher';
import { LocalBuffer } from './buffer/LocalBuffer';
import { logger } from './config';

const SITE_ID = process.env.EDGE_SITE_ID || 'site-001';
const TENANT_ID = process.env.EDGE_TENANT_ID || 'tenant-001';

async function main() {
  logger.info(`InstruWatch Edge Agent starting — site: ${SITE_ID}`);

  // Local SQLite buffer: stores readings when MQTT is unavailable
  const buffer = new LocalBuffer('./data/buffer.db');

  // Cloud MQTT publisher — handles connect/reconnect and buffer replay
  const publisher = new MqttPublisher({ buffer, siteId: SITE_ID, tenantId: TENANT_ID });
  await publisher.connect();

  // ── Modbus Driver ───────────────────────────────────────────────────────
  if (process.env.MODBUS_HOST) {
    const modbus = new ModbusDriver({
      host: process.env.MODBUS_HOST,
      port: parseInt(process.env.MODBUS_PORT || '502', 10),
      tags: loadTagConfig('modbus'),
      onData: (reading) => publisher.publish(reading),
    });
    await modbus.start();
    logger.info('Modbus driver started');
  }

  // ── OPC-UA Driver ───────────────────────────────────────────────────────
  if (process.env.OPCUA_ENDPOINT) {
    const opcua = new OpcUaDriver({
      endpoint: process.env.OPCUA_ENDPOINT,
      tags: loadTagConfig('opcua'),
      onData: (reading) => publisher.publish(reading),
    });
    await opcua.start();
    logger.info('OPC-UA driver started');
  }

  // Graceful shutdown
  process.on('SIGINT', async () => {
    logger.info('Shutting down edge agent…');
    publisher.disconnect();
    process.exit(0);
  });
}

/**
 * In production this loads from a config file or remote config service.
 * For now, loads from a local JSON file per protocol.
 */
function loadTagConfig(protocol: string): TagConfig[] {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    return require(`./config/tags.${protocol}.json`);
  } catch {
    logger.warn(`No tag config found for protocol: ${protocol} — using empty config`);
    return [];
  }
}

export interface TagReading {
  tagId: string;
  tagName: string;
  deviceId: string;
  value: number;
  unit: string;
  quality: 'good' | 'bad' | 'uncertain';
  timestamp: string;
}

export interface TagConfig {
  tagId: string;
  tagName: string;
  deviceId: string;
  unit: string;
  // Modbus-specific
  register?: number;
  registerType?: 'holding' | 'input' | 'coil';
  scale?: number;
  offset?: number;
  // OPC-UA specific
  nodeId?: string;
  // Scan rate override (ms)
  scanRateMs?: number;
}

main().catch((err) => {
  logger.error('Edge agent fatal error', err);
  process.exit(1);
});

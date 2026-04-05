import ModbusRTU from 'modbus-serial';
import type { TagConfig, TagReading } from '../index';
import { logger } from '../config';

interface ModbusDriverOptions {
  host: string;
  port: number;
  unitId?: number;
  defaultScanRateMs?: number;
  tags: TagConfig[];
  onData: (reading: TagReading) => void;
}

export class ModbusDriver {
  private client: ModbusRTU;
  private options: ModbusDriverOptions;
  private isConnected = false;
  private pollTimers: ReturnType<typeof setInterval>[] = [];

  constructor(options: ModbusDriverOptions) {
    this.options = options;
    this.client = new ModbusRTU();
  }

  async start() {
    await this.connect();
    this.startPolling();
  }

  private async connect() {
    const { host, port, unitId = 1 } = this.options;
    try {
      await this.client.connectTCP(host, { port });
      this.client.setID(unitId);
      this.client.setTimeout(2000);
      this.isConnected = true;
      logger.info(`Modbus connected to ${host}:${port}`);
    } catch (err) {
      logger.error(`Modbus connection failed to ${host}:${port}`, err);
      // Retry after 5s
      setTimeout(() => this.connect(), 5000);
    }
  }

  private startPolling() {
    const defaultRate = this.options.defaultScanRateMs ?? 1000;

    // Group tags by scan rate for efficient polling
    const rateGroups = new Map<number, TagConfig[]>();
    for (const tag of this.options.tags) {
      const rate = tag.scanRateMs ?? defaultRate;
      if (!rateGroups.has(rate)) rateGroups.set(rate, []);
      rateGroups.get(rate)!.push(tag);
    }

    for (const [rate, tags] of rateGroups) {
      const timer = setInterval(() => this.pollGroup(tags), rate);
      this.pollTimers.push(timer);
    }
  }

  private async pollGroup(tags: TagConfig[]) {
    if (!this.isConnected) return;

    for (const tag of tags) {
      try {
        const rawValue = await this.readRegister(tag);
        if (rawValue === null) continue;

        const scaled = this.applyScaling(rawValue, tag);
        const reading: TagReading = {
          tagId: tag.tagId,
          tagName: tag.tagName,
          deviceId: tag.deviceId,
          value: scaled,
          unit: tag.unit,
          quality: 'good',
          timestamp: new Date().toISOString(),
        };
        this.options.onData(reading);
      } catch (err) {
        logger.warn(`Failed to read tag ${tag.tagId}`, err);
        this.options.onData({
          tagId: tag.tagId,
          tagName: tag.tagName,
          deviceId: tag.deviceId,
          value: 0,
          unit: tag.unit,
          quality: 'bad',
          timestamp: new Date().toISOString(),
        });

        // Attempt reconnect on connection errors
        const modbusError = err as NodeJS.ErrnoException;
        const errorCode = typeof modbusError.code === 'string' ? modbusError.code : undefined;
        const errorErrno = typeof modbusError.errno === 'string' ? modbusError.errno : undefined;
        if (errorCode === 'ECONNRESET' || errorErrno === 'ECONNRESET') {
          this.isConnected = false;
          await this.connect();
        }
      }
    }
  }

  private async readRegister(tag: TagConfig): Promise<number | null> {
    const addr = tag.register ?? 0;
    switch (tag.registerType ?? 'holding') {
      case 'holding': {
        const data = await this.client.readHoldingRegisters(addr, 1);
        return data.data[0] ?? null;
      }
      case 'input': {
        const data = await this.client.readInputRegisters(addr, 1);
        return data.data[0] ?? null;
      }
      case 'coil': {
        const data = await this.client.readCoils(addr, 1);
        return data.data[0] ? 1 : 0;
      }
      default:
        return null;
    }
  }

  private applyScaling(raw: number, tag: TagConfig): number {
    // Apply scale (multiply) and offset (add) for engineering unit conversion
    // e.g. raw 0–32767 → 0–100 bar: scale=0.00305, offset=0
    const scaled = raw * (tag.scale ?? 1) + (tag.offset ?? 0);
    return Math.round(scaled * 1000) / 1000; // 3 decimal places
  }

  stop() {
    this.pollTimers.forEach(clearInterval);
    this.client.close(() => {});
    this.isConnected = false;
  }
}

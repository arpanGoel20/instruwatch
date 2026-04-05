// ─── Tag / Sensor Data ──────────────────────────────────────────────────────

export type TagStatus = 'normal' | 'warning' | 'critical' | 'offline';
export type TagQuality = 'good' | 'bad' | 'uncertain';

export interface Tag {
  id: string;
  name: string;           // e.g. "FIC-101"
  description: string;    // e.g. "Feed Flow Controller"
  unit: string;           // e.g. "m³/h"
  value: number | null;
  status: TagStatus;
  quality: TagQuality;
  timestamp: string;      // ISO 8601
  deviceId: string;
  loLo?: number;          // Low-low alarm setpoint
  lo?: number;            // Low alarm setpoint
  hi?: number;            // High alarm setpoint
  hiHi?: number;          // High-high alarm setpoint
}

export interface TagHistoryPoint {
  timestamp: string;
  value: number;
  quality: TagQuality;
}

export interface TagHistory {
  tagId: string;
  resolution: string;     // e.g. "1m", "5m", "1h"
  points: TagHistoryPoint[];
}

// ─── Alarms ────────────────────────────────────────────────────────────────

export type AlarmPriority = 1 | 2 | 3 | 4;  // 1=critical, 4=advisory
export type AlarmState = 'active' | 'acknowledged' | 'cleared' | 'shelved';

export interface Alarm {
  id: string;
  tagId: string;
  tagName: string;
  description: string;
  priority: AlarmPriority;
  state: AlarmState;
  triggeredAt: string;
  acknowledgedAt?: string;
  acknowledgedBy?: string;
  clearedAt?: string;
  value: number;
  setpoint: number;
  unit: string;
}

export interface AlarmAcknowledgePayload {
  alarmId: string;
  comment?: string;
}

// ─── Devices ───────────────────────────────────────────────────────────────

export type DeviceProtocol = 'modbus-tcp' | 'opc-ua' | 'hart' | '4-20ma' | 'profibus' | 'dnp3';
export type DeviceHealthStatus = 'healthy' | 'degraded' | 'offline';

export interface Device {
  id: string;
  name: string;
  type: string;           // e.g. "PLC", "Transmitter", "Flow meter"
  protocol: DeviceProtocol;
  address: string;        // IP or bus address
  healthStatus: DeviceHealthStatus;
  healthScore: number;    // 0–100
  lastSeen: string;
  tagCount: number;
  diagnostics?: DeviceDiagnostics;
}

export interface DeviceDiagnostics {
  communicationUptime: number;    // percentage
  measurementDrift?: number;      // % drift from baseline
  lastCalibration?: string;       // ISO date
  hartStatus?: string;            // HART device status byte description
  selfTestResult?: 'pass' | 'fail' | 'unknown';
}

// ─── Anomalies / AI ────────────────────────────────────────────────────────

export type AnomalySeverity = 'low' | 'medium' | 'high';

export interface Anomaly {
  id: string;
  tagId: string;
  tagName: string;
  detectedAt: string;
  severity: AnomalySeverity;
  score: number;              // 0–1, higher = more anomalous
  description: string;        // AI-generated insight
  baselineMean: number;
  baselineStd: number;
  currentValue: number;
}

// ─── Auth / Users ──────────────────────────────────────────────────────────

export type UserRole = 'operator' | 'engineer' | 'manager' | 'integrator';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  tenantId: string;
  lastLogin?: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

// ─── WebSocket Messages ────────────────────────────────────────────────────

export type WsMessageType =
  | 'tag:update'
  | 'alarm:new'
  | 'alarm:updated'
  | 'device:status'
  | 'anomaly:detected'
  | 'ping'
  | 'pong';

export interface WsMessage<T = unknown> {
  type: WsMessageType;
  payload: T;
  timestamp: string;
}

// ─── API Responses ────────────────────────────────────────────────────────

export interface ApiResponse<T> {
  data: T;
  meta?: {
    total?: number;
    page?: number;
    pageSize?: number;
  };
}

export interface ApiError {
  error: string;
  code: string;
  details?: unknown;
}

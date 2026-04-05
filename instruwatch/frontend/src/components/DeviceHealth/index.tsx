import React, { useEffect } from 'react';
import { api } from '../../services/api';
import { useDevicesStore } from '../../store';
import type { Device } from '../../types';

const HEALTH_COLOR = (score: number) => {
  if (score >= 80) return '#22c55e';
  if (score >= 50) return '#f59e0b';
  return '#ef4444';
};

const STATUS_LABEL: Record<Device['healthStatus'], string> = {
  healthy: 'Healthy',
  degraded: 'Degraded',
  offline: 'Offline',
};

export const DeviceHealth: React.FC = () => {
  const { devices, setDevices } = useDevicesStore();

  useEffect(() => {
    api.getDevices().then(setDevices);
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {devices.map((device) => (
        <DeviceRow key={device.id} device={device} />
      ))}
      {devices.length === 0 && (
        <div style={{ color: '#9ca3af', fontSize: 14, padding: '20px 0', textAlign: 'center' }}>
          No devices configured
        </div>
      )}
    </div>
  );
};

const DeviceRow: React.FC<{ device: Device }> = ({ device }) => {
  const color = HEALTH_COLOR(device.healthScore);

  return (
    <div style={{
      border: '1px solid #e5e7eb',
      borderRadius: 8,
      padding: '12px 14px',
      background: '#fff',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
        {/* Health indicator */}
        <span style={{
          width: 10, height: 10, borderRadius: '50%',
          background: color, flexShrink: 0,
          boxShadow: device.healthStatus === 'offline' ? 'none' : `0 0 0 3px ${color}22`,
        }} />

        <span style={{ fontWeight: 500, fontSize: 14, color: '#111827' }}>{device.name}</span>
        <span style={{ fontSize: 11, color: '#9ca3af' }}>{device.type}</span>

        <span style={{
          marginLeft: 'auto',
          fontSize: 11,
          fontWeight: 500,
          color,
          background: color + '15',
          padding: '2px 8px',
          borderRadius: 10,
        }}>
          {STATUS_LABEL[device.healthStatus]}
        </span>
      </div>

      {/* Health score bar */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{ flex: 1, height: 4, borderRadius: 2, background: '#f3f4f6', overflow: 'hidden' }}>
          <div style={{ height: '100%', width: `${device.healthScore}%`, background: color, borderRadius: 2, transition: 'width 0.5s ease' }} />
        </div>
        <span style={{ fontSize: 12, color: '#6b7280', minWidth: 32, textAlign: 'right' }}>
          {device.healthScore}%
        </span>
      </div>

      {/* Meta info */}
      <div style={{ display: 'flex', gap: 16, marginTop: 8 }}>
        <MetaItem label="Protocol" value={device.protocol} />
        <MetaItem label="Tags" value={String(device.tagCount)} />
        <MetaItem label="Address" value={device.address} />
        {device.lastSeen && (
          <MetaItem
            label="Last seen"
            value={new Date(device.lastSeen).toLocaleTimeString()}
          />
        )}
      </div>

      {/* Diagnostics */}
      {device.diagnostics && (
        <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid #f3f4f6', display: 'flex', gap: 16, flexWrap: 'wrap' }}>
          {device.diagnostics.communicationUptime !== undefined && (
            <MetaItem label="Comm uptime" value={`${device.diagnostics.communicationUptime}%`} />
          )}
          {device.diagnostics.lastCalibration && (
            <MetaItem label="Last calibration" value={new Date(device.diagnostics.lastCalibration).toLocaleDateString()} />
          )}
          {device.diagnostics.selfTestResult && (
            <MetaItem
              label="Self-test"
              value={device.diagnostics.selfTestResult.toUpperCase()}
              valueColor={device.diagnostics.selfTestResult === 'pass' ? '#22c55e' : '#ef4444'}
            />
          )}
        </div>
      )}
    </div>
  );
};

const MetaItem: React.FC<{ label: string; value: string; valueColor?: string }> = ({ label, value, valueColor }) => (
  <div>
    <div style={{ fontSize: 10, color: '#9ca3af', marginBottom: 1 }}>{label}</div>
    <div style={{ fontSize: 12, color: valueColor ?? '#374151', fontWeight: 500 }}>{value}</div>
  </div>
);

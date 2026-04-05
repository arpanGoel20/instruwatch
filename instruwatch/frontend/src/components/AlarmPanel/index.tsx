import React, { useState } from 'react';
import type { Alarm } from '../../types';
import { api } from '../../services/api';
import { useAlarmsStore } from '../../store';

const PRIORITY_LABELS: Record<number, string> = {
  1: 'CRITICAL',
  2: 'HIGH',
  3: 'MEDIUM',
  4: 'ADVISORY',
};

const PRIORITY_COLORS: Record<number, string> = {
  1: '#ef4444',
  2: '#f97316',
  3: '#f59e0b',
  4: '#6b7280',
};

export const AlarmPanel: React.FC = () => {
  const { alarms, updateAlarm } = useAlarmsStore();
  const [acknowledging, setAcknowledging] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'active' | 'acknowledged'>('active');

  const filtered = alarms.filter((a) =>
    filter === 'all' ? true : a.state === filter
  );

  const handleAcknowledge = async (alarm: Alarm) => {
    setAcknowledging(alarm.id);
    try {
      const updated = await api.acknowledgeAlarm({ alarmId: alarm.id });
      updateAlarm(alarm.id, updated);
    } catch (err) {
      console.error('Failed to acknowledge alarm', err);
    } finally {
      setAcknowledging(null);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {/* Filter tabs */}
      <div style={{ display: 'flex', gap: 8 }}>
        {(['active', 'acknowledged', 'all'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            style={{
              padding: '4px 12px',
              borderRadius: 6,
              border: '1px solid',
              borderColor: filter === f ? '#3b82f6' : '#e5e7eb',
              background: filter === f ? '#eff6ff' : 'transparent',
              color: filter === f ? '#1d4ed8' : '#6b7280',
              cursor: 'pointer',
              fontSize: 13,
              fontWeight: filter === f ? 500 : 400,
            }}
          >
            {f.charAt(0).toUpperCase() + f.slice(1)}
            {f === 'active' && (
              <span style={{ marginLeft: 6, background: '#ef4444', color: '#fff', borderRadius: 10, padding: '1px 6px', fontSize: 11 }}>
                {alarms.filter((a) => a.state === 'active').length}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Alarm rows */}
      {filtered.length === 0 ? (
        <div style={{ color: '#9ca3af', fontSize: 14, textAlign: 'center', padding: '24px 0' }}>
          No {filter} alarms
        </div>
      ) : (
        filtered.map((alarm) => (
          <AlarmRow
            key={alarm.id}
            alarm={alarm}
            isAcknowledging={acknowledging === alarm.id}
            onAcknowledge={handleAcknowledge}
          />
        ))
      )}
    </div>
  );
};

interface AlarmRowProps {
  alarm: Alarm;
  isAcknowledging: boolean;
  onAcknowledge: (alarm: Alarm) => void;
}

const AlarmRow: React.FC<AlarmRowProps> = ({ alarm, isAcknowledging, onAcknowledge }) => {
  const color = PRIORITY_COLORS[alarm.priority];
  const label = PRIORITY_LABELS[alarm.priority];
  const isActive = alarm.state === 'active';

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '10px 14px',
        borderRadius: 8,
        border: `1px solid ${isActive ? color + '40' : '#e5e7eb'}`,
        background: isActive ? color + '08' : '#f9fafb',
      }}
    >
      {/* Priority badge */}
      <span
        style={{
          minWidth: 72,
          fontSize: 10,
          fontWeight: 600,
          letterSpacing: '0.05em',
          color,
          background: color + '15',
          padding: '2px 6px',
          borderRadius: 4,
          textAlign: 'center',
        }}
      >
        {label}
      </span>

      {/* Content */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13, fontWeight: 500, color: '#111827', display: 'flex', gap: 8 }}>
          <span>{alarm.tagName}</span>
          <span style={{ color: '#6b7280', fontWeight: 400 }}>—</span>
          <span style={{ color: '#6b7280', fontWeight: 400, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {alarm.description}
          </span>
        </div>
        <div style={{ fontSize: 12, color: '#9ca3af', marginTop: 2 }}>
          {new Date(alarm.triggeredAt).toLocaleString()} •{' '}
          Value: <strong style={{ color: '#374151' }}>{alarm.value.toFixed(2)} {alarm.unit}</strong>
          {' '}(setpoint: {alarm.setpoint.toFixed(2)})
        </div>
      </div>

      {/* Acknowledge button */}
      {isActive && (
        <button
          onClick={() => onAcknowledge(alarm)}
          disabled={isAcknowledging}
          style={{
            padding: '5px 12px',
            fontSize: 12,
            borderRadius: 6,
            border: '1px solid #d1d5db',
            background: '#fff',
            cursor: isAcknowledging ? 'wait' : 'pointer',
            color: '#374151',
            whiteSpace: 'nowrap',
          }}
        >
          {isAcknowledging ? 'ACK...' : 'Acknowledge'}
        </button>
      )}

      {alarm.state === 'acknowledged' && (
        <span style={{ fontSize: 12, color: '#10b981', whiteSpace: 'nowrap' }}>
          ✓ ACK'd by {alarm.acknowledgedBy}
        </span>
      )}
    </div>
  );
};

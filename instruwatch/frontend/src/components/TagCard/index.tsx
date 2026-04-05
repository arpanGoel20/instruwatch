import React from 'react';
import type { Tag } from '../../types';
import styles from './TagCard.module.css';

interface TagCardProps {
  tag: Tag;
  onClick?: (tag: Tag) => void;
}

const STATUS_COLORS: Record<Tag['status'], string> = {
  normal: '#22c55e',
  warning: '#f59e0b',
  critical: '#ef4444',
  offline: '#6b7280',
};

const QUALITY_LABEL: Record<Tag['quality'], string> = {
  good: '',
  bad: 'BAD',
  uncertain: 'UNC',
};

export const TagCard: React.FC<TagCardProps> = ({ tag, onClick }) => {
  const color = STATUS_COLORS[tag.status];
  const qualityLabel = QUALITY_LABEL[tag.quality];

  const formatValue = (val: number | null) => {
    if (val === null) return '—';
    return val.toFixed(2);
  };

  const formatTime = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  };

  return (
    <div
      className={styles.card}
      style={{ borderLeft: `3px solid ${color}` }}
      onClick={() => onClick?.(tag)}
      role="button"
      tabIndex={0}
    >
      <div className={styles.header}>
        <span className={styles.tagName}>{tag.name}</span>
        <span
          className={styles.statusDot}
          style={{ background: color }}
          title={tag.status}
        />
      </div>

      <div className={styles.description}>{tag.description}</div>

      <div className={styles.valueRow}>
        <span className={styles.value}>{formatValue(tag.value)}</span>
        <span className={styles.unit}>{tag.unit}</span>
        {qualityLabel && (
          <span className={styles.qualityBadge}>{qualityLabel}</span>
        )}
      </div>

      {/* Setpoint band visual */}
      {tag.value !== null && (tag.lo !== undefined || tag.hi !== undefined) && (
        <SetpointBar tag={tag} color={color} />
      )}

      <div className={styles.footer}>
        <span className={styles.timestamp}>{formatTime(tag.timestamp)}</span>
        <span className={styles.device}>{tag.deviceId}</span>
      </div>
    </div>
  );
};

// Mini visual showing where the current value sits within the alarm bands
const SetpointBar: React.FC<{ tag: Tag; color: string }> = ({ tag, color }) => {
  const lo = tag.loLo ?? tag.lo ?? 0;
  const hi = tag.hiHi ?? tag.hi ?? 100;
  const range = hi - lo;
  if (range <= 0 || tag.value === null) return null;

  const pct = Math.min(100, Math.max(0, ((tag.value - lo) / range) * 100));

  return (
    <div className={styles.setpointBar}>
      <div className={styles.track}>
        <div
          className={styles.fill}
          style={{ width: `${pct}%`, background: color }}
        />
        <div className={styles.thumb} style={{ left: `${pct}%` }} />
      </div>
      <div className={styles.bandLabels}>
        <span>{lo}</span>
        <span>{hi}</span>
      </div>
    </div>
  );
};

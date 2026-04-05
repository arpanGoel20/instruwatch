import React, { useEffect, useState } from 'react';
import { TrendChart } from '../components/TrendChart';
import { DeviceHealth } from '../components/DeviceHealth';
import { useTagsStore, useAnomaliesStore } from '../store';
import { useWebSocket } from '../hooks/useWebSocket';
import { api } from '../services/api';
import type { Tag, Anomaly } from '../types';

type View = 'trends' | 'devices' | 'anomalies';

export const EngineerView: React.FC = () => {
  const [activeView, setActiveView] = useState<View>('trends');
  const [selectedTag, setSelectedTag] = useState<Tag | null>(null);
  const { tags, setTags, updateTag } = useTagsStore();
  const { anomalies, setAnomalies, addAnomaly } = useAnomaliesStore();
  const { subscribe } = useWebSocket();

  useEffect(() => {
    api.getTags().then(setTags);
    api.getAnomalies().then(setAnomalies);
  }, []);

  useEffect(() => {
    const unsub = subscribe<Tag>('tag:update', (tag) => updateTag(tag.id, tag));
    const unsubAnomaly = subscribe<Anomaly>('anomaly:detected', addAnomaly);
    return () => { unsub(); unsubAnomaly(); };
  }, [subscribe]);

  const tagList = Array.from(tags.values());

  return (
    <div>
      {/* View tabs */}
      <div style={{ display: 'flex', gap: 4, marginBottom: 20, borderBottom: '1px solid #e5e7eb', paddingBottom: 0 }}>
        {(['trends', 'devices', 'anomalies'] as View[]).map((v) => (
          <button
            key={v}
            onClick={() => setActiveView(v)}
            style={{
              padding: '8px 16px',
              background: 'none',
              border: 'none',
              borderBottom: `2px solid ${activeView === v ? '#2563eb' : 'transparent'}`,
              color: activeView === v ? '#2563eb' : '#6b7280',
              fontWeight: activeView === v ? 500 : 400,
              fontSize: 14,
              cursor: 'pointer',
              marginBottom: -1,
            }}
          >
            {v.charAt(0).toUpperCase() + v.slice(1)}
            {v === 'anomalies' && anomalies.length > 0 && (
              <span style={{ marginLeft: 6, background: '#fef3c7', color: '#d97706', borderRadius: 8, padding: '1px 5px', fontSize: 11 }}>
                {anomalies.length}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Trends view */}
      {activeView === 'trends' && (
        <div style={{ display: 'grid', gridTemplateColumns: '260px 1fr', gap: 16 }}>
          {/* Tag selector */}
          <div style={{ background: '#fff', borderRadius: 10, border: '1px solid #e5e7eb', padding: 12, overflowY: 'auto', maxHeight: 'calc(100vh - 160px)' }}>
            <div style={{ fontSize: 12, color: '#9ca3af', marginBottom: 8, fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Tags ({tagList.length})
            </div>
            {tagList.map((tag) => (
              <div
                key={tag.id}
                onClick={() => setSelectedTag(tag)}
                style={{
                  padding: '7px 10px',
                  borderRadius: 6,
                  cursor: 'pointer',
                  background: selectedTag?.id === tag.id ? '#eff6ff' : 'transparent',
                  color: selectedTag?.id === tag.id ? '#1d4ed8' : '#374151',
                  fontSize: 13,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8,
                  marginBottom: 1,
                }}
              >
                <span>{tag.name}</span>
                <span style={{ fontSize: 11, color: '#9ca3af', whiteSpace: 'nowrap' }}>
                  {tag.value !== null ? `${tag.value.toFixed(1)} ${tag.unit}` : '—'}
                </span>
              </div>
            ))}
          </div>

          {/* Trend chart */}
          <div style={{ background: '#fff', borderRadius: 10, border: '1px solid #e5e7eb', padding: 20 }}>
            {selectedTag ? (
              <>
                <div style={{ marginBottom: 16 }}>
                  <span style={{ fontWeight: 500, fontSize: 16 }}>{selectedTag.name}</span>
                  <span style={{ color: '#9ca3af', fontSize: 13, marginLeft: 8 }}>{selectedTag.description}</span>
                </div>
                <TrendChart tag={selectedTag} rangeHours={6} />
                <SetpointInfo tag={selectedTag} />
              </>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 280, color: '#9ca3af', fontSize: 14 }}>
                Select a tag to view its trend
              </div>
            )}
          </div>
        </div>
      )}

      {/* Devices view */}
      {activeView === 'devices' && (
        <div style={{ maxWidth: 900 }}>
          <DeviceHealth />
        </div>
      )}

      {/* Anomalies view */}
      {activeView === 'anomalies' && (
        <div style={{ maxWidth: 900 }}>
          {anomalies.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '48px 0', color: '#9ca3af' }}>
              No anomalies detected in the current period
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {anomalies.map((anomaly) => (
                <AnomalyCard key={anomaly.id} anomaly={anomaly} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// ─── Sub-components ────────────────────────────────────────────────────────

const SEVERITY_COLORS: Record<string, string> = {
  high: '#ef4444', medium: '#f59e0b', low: '#6b7280',
};

const AnomalyCard: React.FC<{ anomaly: Anomaly }> = ({ anomaly }) => {
  const color = SEVERITY_COLORS[anomaly.severity] ?? '#6b7280';
  return (
    <div style={{
      border: `1px solid ${color}30`,
      borderLeft: `3px solid ${color}`,
      background: color + '05',
      borderRadius: 8,
      padding: '12px 16px',
    }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginBottom: 6 }}>
        <span style={{ fontWeight: 500, fontSize: 14 }}>{anomaly.tagName}</span>
        <span style={{
          fontSize: 10,
          fontWeight: 600,
          color,
          background: color + '15',
          padding: '2px 6px',
          borderRadius: 4,
          textTransform: 'uppercase',
          letterSpacing: '0.05em',
        }}>
          {anomaly.severity}
        </span>
        <span style={{ fontSize: 12, color: '#9ca3af', marginLeft: 'auto' }}>
          Score: {(anomaly.score * 100).toFixed(0)}%
        </span>
      </div>
      <p style={{ margin: '0 0 8px', fontSize: 13, color: '#374151', lineHeight: 1.5 }}>
        {anomaly.description}
      </p>
      <div style={{ display: 'flex', gap: 16, fontSize: 12, color: '#9ca3af' }}>
        <span>Detected: {new Date(anomaly.detectedAt).toLocaleString()}</span>
        <span>Baseline: {anomaly.baselineMean.toFixed(2)} ± {anomaly.baselineStd.toFixed(2)}</span>
        <span>Current: <strong style={{ color: '#374151' }}>{anomaly.currentValue.toFixed(2)}</strong></span>
      </div>
    </div>
  );
};

const SetpointInfo: React.FC<{ tag: Tag }> = ({ tag }) => {
  const bands = [
    { key: 'hiHi', label: 'High-High', value: tag.hiHi, color: '#ef4444' },
    { key: 'hi',   label: 'High',      value: tag.hi,   color: '#f59e0b' },
    { key: 'lo',   label: 'Low',       value: tag.lo,   color: '#f59e0b' },
    { key: 'loLo', label: 'Low-Low',   value: tag.loLo, color: '#ef4444' },
  ].filter((b) => b.value !== undefined);

  if (bands.length === 0) return null;

  return (
    <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid #f3f4f6' }}>
      <div style={{ fontSize: 12, color: '#9ca3af', marginBottom: 8, fontWeight: 500 }}>Alarm setpoints</div>
      <div style={{ display: 'flex', gap: 16 }}>
        {bands.map((b) => (
          <div key={b.key}>
            <div style={{ fontSize: 10, color: '#9ca3af' }}>{b.label}</div>
            <div style={{ fontSize: 13, fontWeight: 500, color: b.color }}>{b.value} {tag.unit}</div>
          </div>
        ))}
      </div>
    </div>
  );
};

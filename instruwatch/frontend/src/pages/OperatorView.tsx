import React, { useEffect, useState } from 'react';
import { TagCard } from '../components/TagCard';
import { AlarmPanel } from '../components/AlarmPanel';
import { TrendChart } from '../components/TrendChart';
import { useWebSocket } from '../hooks/useWebSocket';
import { useTagsStore, useAlarmsStore } from '../store';
import { api } from '../services/api';
import type { Tag, Alarm, WsMessage } from '../types';

export const OperatorView: React.FC = () => {
  const { tags, setTags, updateTag } = useTagsStore();
  const { setAlarms, addAlarm, updateAlarm, activeCount } = useAlarmsStore();
  const [selectedTag, setSelectedTag] = useState<Tag | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const { subscribe } = useWebSocket({
    onOpen: () => setWsConnected(true),
    onClose: () => setWsConnected(false),
  });

  // Initial data load
  useEffect(() => {
    Promise.all([api.getTags(), api.getAlarms()]).then(([fetchedTags, fetchedAlarms]) => {
      setTags(fetchedTags);
      setAlarms(fetchedAlarms);
    });
  }, []);

  // Real-time WebSocket subscriptions
  useEffect(() => {
    const unsubTag = subscribe<Tag>('tag:update', (tag) => {
      updateTag(tag.id, tag);
    });
    const unsubNewAlarm = subscribe<Alarm>('alarm:new', (alarm) => {
      addAlarm(alarm);
    });
    const unsubAlarmUpdate = subscribe<Alarm>('alarm:updated', (alarm) => {
      updateAlarm(alarm.id, alarm);
    });

    return () => {
      unsubTag();
      unsubNewAlarm();
      unsubAlarmUpdate();
    };
  }, [subscribe]);

  const tagList = Array.from(tags.values());

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 360px', gap: 20, height: '100%' }}>

      {/* Main area */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

        {/* Status bar */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '10px 16px', background: '#f9fafb', borderRadius: 8, border: '1px solid #e5e7eb' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: wsConnected ? '#22c55e' : '#ef4444', display: 'inline-block' }} />
            <span style={{ fontSize: 13, color: '#6b7280' }}>{wsConnected ? 'Live' : 'Reconnecting…'}</span>
          </div>
          <div style={{ fontSize: 13, color: '#6b7280' }}>
            <strong style={{ color: '#111827' }}>{tagList.length}</strong> tags
          </div>
          <div style={{ fontSize: 13, color: activeCount > 0 ? '#ef4444' : '#6b7280' }}>
            <strong>{activeCount}</strong> active alarms
          </div>
          <div style={{ marginLeft: 'auto', fontSize: 12, color: '#9ca3af' }}>
            {new Date().toLocaleString()}
          </div>
        </div>

        {/* Tag grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 12 }}>
          {tagList.map((tag) => (
            <TagCard
              key={tag.id}
              tag={tag}
              onClick={setSelectedTag}
            />
          ))}
        </div>

        {/* Trend panel for selected tag */}
        {selectedTag && (
          <div style={{ background: '#fff', borderRadius: 10, border: '1px solid #e5e7eb', padding: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div>
                <span style={{ fontWeight: 500, fontSize: 15 }}>{selectedTag.name}</span>
                <span style={{ color: '#9ca3af', fontSize: 13, marginLeft: 8 }}>{selectedTag.description}</span>
              </div>
              <button
                onClick={() => setSelectedTag(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#9ca3af', fontSize: 18 }}
              >
                ×
              </button>
            </div>
            <TrendChart tag={selectedTag} />
          </div>
        )}
      </div>

      {/* Right sidebar - Alarms */}
      <div style={{ background: '#fff', borderRadius: 10, border: '1px solid #e5e7eb', padding: 16, overflowY: 'auto' }}>
        <h3 style={{ margin: '0 0 14px', fontSize: 15, fontWeight: 500 }}>
          Alarm console
          {activeCount > 0 && (
            <span style={{ marginLeft: 8, background: '#fee2e2', color: '#dc2626', borderRadius: 10, padding: '2px 8px', fontSize: 11, fontWeight: 600 }}>
              {activeCount} ACTIVE
            </span>
          )}
        </h3>
        <AlarmPanel />
      </div>
    </div>
  );
};

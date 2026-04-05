import React, { useEffect, useState } from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, ReferenceLine,
} from 'recharts';
import { format, subHours } from 'date-fns';
import type { Tag, TagHistoryPoint } from '../../types';
import { api } from '../../services/api';

interface TrendChartProps {
  tag: Tag;
  rangeHours?: number;
}

const RANGE_OPTIONS = [1, 6, 12, 24, 48];

export const TrendChart: React.FC<TrendChartProps> = ({ tag, rangeHours: initialRange = 1 }) => {
  const [points, setPoints] = useState<TagHistoryPoint[]>([]);
  const [rangeHours, setRangeHours] = useState(initialRange);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchHistory = async () => {
      setLoading(true);
      try {
        const to = new Date().toISOString();
        const from = subHours(new Date(), rangeHours).toISOString();
        const resolution = rangeHours <= 1 ? '10s' : rangeHours <= 6 ? '1m' : rangeHours <= 24 ? '5m' : '15m';
        const history = await api.getTagHistory(tag.id, from, to, resolution);
        setPoints(history.points);
      } catch (err) {
        console.error('Failed to load trend data', err);
      } finally {
        setLoading(false);
      }
    };

    fetchHistory();
  }, [tag.id, rangeHours]);

  const chartData = points.map((p) => ({
    time: new Date(p.timestamp).getTime(),
    value: p.quality === 'bad' ? null : p.value,
  }));

  const formatXAxis = (tick: number) => {
    if (rangeHours <= 1) return format(new Date(tick), 'HH:mm:ss');
    if (rangeHours <= 24) return format(new Date(tick), 'HH:mm');
    return format(new Date(tick), 'MM/dd HH:mm');
  };

  return (
    <div>
      {/* Range selector */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
        {RANGE_OPTIONS.map((h) => (
          <button
            key={h}
            onClick={() => setRangeHours(h)}
            style={{
              padding: '3px 10px',
              borderRadius: 5,
              border: '1px solid',
              borderColor: rangeHours === h ? '#3b82f6' : '#e5e7eb',
              background: rangeHours === h ? '#3b82f6' : 'transparent',
              color: rangeHours === h ? '#fff' : '#6b7280',
              cursor: 'pointer',
              fontSize: 12,
            }}
          >
            {h}h
          </button>
        ))}
      </div>

      {loading ? (
        <div style={{ height: 220, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#9ca3af', fontSize: 13 }}>
          Loading trend data…
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={chartData} margin={{ top: 4, right: 16, bottom: 4, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis
              dataKey="time"
              type="number"
              domain={['auto', 'auto']}
              tickFormatter={formatXAxis}
              tick={{ fontSize: 11, fill: '#9ca3af' }}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              tick={{ fontSize: 11, fill: '#9ca3af' }}
              tickLine={false}
              axisLine={false}
              unit={` ${tag.unit}`}
              width={60}
            />
            <Tooltip
              contentStyle={{ fontSize: 12, border: '1px solid #e5e7eb', borderRadius: 6 }}
              formatter={(val: number) => [`${val?.toFixed(3)} ${tag.unit}`, tag.name]}
              labelFormatter={(ts: number) => format(new Date(ts), 'yyyy-MM-dd HH:mm:ss')}
            />

            {/* Alarm setpoint reference lines */}
            {tag.hiHi !== undefined && (
              <ReferenceLine y={tag.hiHi} stroke="#ef4444" strokeDasharray="4 2" label={{ value: 'HH', fill: '#ef4444', fontSize: 10 }} />
            )}
            {tag.hi !== undefined && (
              <ReferenceLine y={tag.hi} stroke="#f59e0b" strokeDasharray="4 2" label={{ value: 'H', fill: '#f59e0b', fontSize: 10 }} />
            )}
            {tag.lo !== undefined && (
              <ReferenceLine y={tag.lo} stroke="#f59e0b" strokeDasharray="4 2" label={{ value: 'L', fill: '#f59e0b', fontSize: 10 }} />
            )}
            {tag.loLo !== undefined && (
              <ReferenceLine y={tag.loLo} stroke="#ef4444" strokeDasharray="4 2" label={{ value: 'LL', fill: '#ef4444', fontSize: 10 }} />
            )}

            <Line
              type="monotone"
              dataKey="value"
              stroke="#3b82f6"
              strokeWidth={1.5}
              dot={false}
              connectNulls={false}
            />
          </LineChart>
        </ResponsiveContainer>
      )}
    </div>
  );
};

import { create } from 'zustand';
import type { Tag, Alarm, Device, Anomaly, User } from '../types';

// ─── Auth Store ───────────────────────────────────────────────────────────

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  setUser: (user: User | null) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isAuthenticated: !!localStorage.getItem('accessToken'),
  setUser: (user) => set({ user, isAuthenticated: !!user }),
}));

// ─── Tags Store ───────────────────────────────────────────────────────────

interface TagsState {
  tags: Map<string, Tag>;
  isLoading: boolean;
  setTags: (tags: Tag[]) => void;
  updateTag: (tagId: string, update: Partial<Tag>) => void;
  setLoading: (loading: boolean) => void;
}

export const useTagsStore = create<TagsState>((set) => ({
  tags: new Map(),
  isLoading: false,
  setTags: (tags) =>
    set({ tags: new Map(tags.map((t) => [t.id, t])) }),
  updateTag: (tagId, update) =>
    set((state) => {
      const existing = state.tags.get(tagId);
      if (!existing) return state;
      const updated = new Map(state.tags);
      updated.set(tagId, { ...existing, ...update });
      return { tags: updated };
    }),
  setLoading: (isLoading) => set({ isLoading }),
}));

// ─── Alarms Store ─────────────────────────────────────────────────────────

interface AlarmsState {
  alarms: Alarm[];
  activeCount: number;
  setAlarms: (alarms: Alarm[]) => void;
  addAlarm: (alarm: Alarm) => void;
  updateAlarm: (alarmId: string, update: Partial<Alarm>) => void;
}

export const useAlarmsStore = create<AlarmsState>((set) => ({
  alarms: [],
  activeCount: 0,
  setAlarms: (alarms) =>
    set({
      alarms,
      activeCount: alarms.filter((a) => a.state === 'active').length,
    }),
  addAlarm: (alarm) =>
    set((state) => ({
      alarms: [alarm, ...state.alarms],
      activeCount: state.activeCount + (alarm.state === 'active' ? 1 : 0),
    })),
  updateAlarm: (alarmId, update) =>
    set((state) => {
      const alarms = state.alarms.map((a) =>
        a.id === alarmId ? { ...a, ...update } : a
      );
      return {
        alarms,
        activeCount: alarms.filter((a) => a.state === 'active').length,
      };
    }),
}));

// ─── Devices Store ────────────────────────────────────────────────────────

interface DevicesState {
  devices: Device[];
  setDevices: (devices: Device[]) => void;
  updateDeviceStatus: (deviceId: string, update: Partial<Device>) => void;
}

export const useDevicesStore = create<DevicesState>((set) => ({
  devices: [],
  setDevices: (devices) => set({ devices }),
  updateDeviceStatus: (deviceId, update) =>
    set((state) => ({
      devices: state.devices.map((d) =>
        d.id === deviceId ? { ...d, ...update } : d
      ),
    })),
}));

// ─── Anomalies Store ──────────────────────────────────────────────────────

interface AnomaliesState {
  anomalies: Anomaly[];
  setAnomalies: (anomalies: Anomaly[]) => void;
  addAnomaly: (anomaly: Anomaly) => void;
}

export const useAnomaliesStore = create<AnomaliesState>((set) => ({
  anomalies: [],
  setAnomalies: (anomalies) => set({ anomalies }),
  addAnomaly: (anomaly) =>
    set((state) => ({ anomalies: [anomaly, ...state.anomalies] })),
}));

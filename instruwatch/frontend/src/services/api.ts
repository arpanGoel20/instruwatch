import axios, { AxiosInstance } from 'axios';
import type {
  Tag, TagHistory, Alarm, AlarmAcknowledgePayload,
  Device, Anomaly, User, AuthTokens, ApiResponse
} from '../types';

class ApiService {
  private client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: import.meta.env.VITE_API_URL || 'http://localhost:4000',
      headers: { 'Content-Type': 'application/json' },
    });

    // Attach JWT to every request
    this.client.interceptors.request.use((config) => {
      const token = localStorage.getItem('accessToken');
      if (token) config.headers.Authorization = `Bearer ${token}`;
      return config;
    });

    // Auto-refresh on 401
    this.client.interceptors.response.use(
      (res) => res,
      async (err) => {
        if (err.response?.status === 401) {
          try {
            await this.refreshToken();
            return this.client.request(err.config);
          } catch {
            localStorage.removeItem('accessToken');
            window.location.href = '/login';
          }
        }
        return Promise.reject(err);
      }
    );
  }

  // ─── Auth ──────────────────────────────────────────────────────────────

  async login(email: string, password: string): Promise<AuthTokens> {
    const { data } = await this.client.post<AuthTokens>('/auth/login', { email, password });
    localStorage.setItem('accessToken', data.accessToken);
    localStorage.setItem('refreshToken', data.refreshToken);
    return data;
  }

  async logout(): Promise<void> {
    await this.client.post('/auth/logout');
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
  }

  async refreshToken(): Promise<AuthTokens> {
    const refreshToken = localStorage.getItem('refreshToken');
    const { data } = await this.client.post<AuthTokens>('/auth/refresh', { refreshToken });
    localStorage.setItem('accessToken', data.accessToken);
    return data;
  }

  async getMe(): Promise<User> {
    const { data } = await this.client.get<ApiResponse<User>>('/auth/me');
    return data.data;
  }

  // ─── Tags ──────────────────────────────────────────────────────────────

  async getTags(deviceId?: string): Promise<Tag[]> {
    const params = deviceId ? { deviceId } : {};
    const { data } = await this.client.get<ApiResponse<Tag[]>>('/tags', { params });
    return data.data;
  }

  async getTag(tagId: string): Promise<Tag> {
    const { data } = await this.client.get<ApiResponse<Tag>>(`/tags/${tagId}`);
    return data.data;
  }

  async getTagHistory(
    tagId: string,
    from: string,
    to: string,
    resolution = '1m'
  ): Promise<TagHistory> {
    const { data } = await this.client.get<ApiResponse<TagHistory>>(
      `/tags/${tagId}/history`,
      { params: { from, to, resolution } }
    );
    return data.data;
  }

  // ─── Alarms ────────────────────────────────────────────────────────────

  async getAlarms(state?: string): Promise<Alarm[]> {
    const params = state ? { state } : {};
    const { data } = await this.client.get<ApiResponse<Alarm[]>>('/alarms', { params });
    return data.data;
  }

  async acknowledgeAlarm(payload: AlarmAcknowledgePayload): Promise<Alarm> {
    const { data } = await this.client.post<ApiResponse<Alarm>>(
      `/alarms/${payload.alarmId}/acknowledge`,
      { comment: payload.comment }
    );
    return data.data;
  }

  async shelveAlarm(alarmId: string, durationMinutes: number): Promise<Alarm> {
    const { data } = await this.client.post<ApiResponse<Alarm>>(
      `/alarms/${alarmId}/shelve`,
      { durationMinutes }
    );
    return data.data;
  }

  // ─── Devices ───────────────────────────────────────────────────────────

  async getDevices(): Promise<Device[]> {
    const { data } = await this.client.get<ApiResponse<Device[]>>('/devices');
    return data.data;
  }

  async getDevice(deviceId: string): Promise<Device> {
    const { data } = await this.client.get<ApiResponse<Device>>(`/devices/${deviceId}`);
    return data.data;
  }

  // ─── Anomalies ─────────────────────────────────────────────────────────

  async getAnomalies(severity?: string): Promise<Anomaly[]> {
    const params = severity ? { severity } : {};
    const { data } = await this.client.get<ApiResponse<Anomaly[]>>('/anomalies', { params });
    return data.data;
  }
}

export const api = new ApiService();

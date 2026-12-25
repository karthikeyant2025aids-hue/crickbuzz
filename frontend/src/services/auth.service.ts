import type { UserDTO } from '@krikbuzz/shared';
import { api } from './api';

export interface AuthResponse {
  token: string;
  user: UserDTO;
}

export const authService = {
  async signup(input: { name: string; email: string; password: string }): Promise<AuthResponse> {
    const { data } = await api.post<AuthResponse>('/auth/signup', input);
    return data;
  },
  async login(input: { email: string; password: string }): Promise<AuthResponse> {
    const { data } = await api.post<AuthResponse>('/auth/login', input);
    return data;
  },
  async me(): Promise<{ user: UserDTO }> {
    const { data } = await api.get<{ user: UserDTO }>('/auth/me');
    return data;
  },
  async logout(): Promise<void> {
    await api.post('/auth/logout').catch(() => undefined);
  },
};

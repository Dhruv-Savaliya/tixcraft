import type { LoginResponse, UserSummary } from '@tixcraft/contracts';
import { apiRequest } from '@/lib/api-client';

const json = (body: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(body) });

export const login = (email: string, password: string) =>
  apiRequest<LoginResponse>('/auth/login', json({ email, password }));

export const register = (email: string, password: string) =>
  apiRequest<UserSummary>('/auth/register', json({ email, password }));

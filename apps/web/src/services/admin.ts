import type { AdminStatsResponse } from '@tixcraft/contracts';
import { authedRequest } from '@/lib/authed-request';

export const getAdminStats = (token: string) =>
  authedRequest<AdminStatsResponse>(token, '/admin/stats');

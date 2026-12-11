import type { HealthResponse, ReadinessResponse } from '@tixcraft/contracts';
import { ApiClientError, apiRequest } from '@/lib/api-client';

export interface BackendConnectivitySnapshot {
  health: HealthResponse;
  readiness:
    | { ok: true; payload: ReadinessResponse }
    | { ok: false; statusCode: number; code: string; message: string };
  checkedAt: string;
}

export async function fetchBackendConnectivity(): Promise<BackendConnectivitySnapshot> {
  const health = await apiRequest<HealthResponse>('/health');

  try {
    const payload = await apiRequest<ReadinessResponse>('/health/ready');
    return {
      health,
      readiness: { ok: true, payload },
      checkedAt: new Date().toISOString(),
    };
  } catch (error) {
    if (error instanceof ApiClientError) {
      return {
        health,
        readiness: {
          ok: false,
          statusCode: error.statusCode,
          code: error.code,
          message: error.message,
        },
        checkedAt: new Date().toISOString(),
      };
    }

    throw error;
  }
}

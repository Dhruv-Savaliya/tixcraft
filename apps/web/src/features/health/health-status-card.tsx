'use client';

import { useQuery } from '@tanstack/react-query';
import { Activity, Database, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ErrorNotice } from '@/components/ui/error-notice';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/ui/status-badge';
import { getApiBaseUrl } from '@/lib/env';
import { fetchBackendConnectivity } from '@/services/health';

export function HealthStatusCard() {
  const apiBaseUrl = getApiBaseUrl();
  const { data, error, isPending, isFetching, refetch } = useQuery({
    queryKey: ['backend-connectivity'],
    queryFn: fetchBackendConnectivity,
  });

  if (isPending) {
    return (
      <section
        aria-busy="true"
        aria-label="Backend connectivity status"
        className="rounded-2xl border border-[var(--tix-border)] bg-[var(--tix-surface)] p-5 shadow-xs sm:p-6"
      >
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-lg font-semibold">Backend connectivity</h3>
            <p className="text-sm text-[var(--tix-muted)]">Checking backend connectivity...</p>
          </div>
          <StatusBadge tone="neutral">Checking</StatusBadge>
        </div>
        <div className="mt-4 space-y-3">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-24 w-full rounded-xl" />
        </div>
      </section>
    );
  }

  if (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'Unable to connect to the Tixcraft NestJS API server.';

    return (
      <section
        aria-label="Backend connectivity status"
        className="rounded-2xl border border-[var(--tix-border)] bg-[var(--tix-surface)] p-5 shadow-xs sm:p-6"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold">Backend connectivity</h3>
            <p className="text-xs text-[var(--tix-muted)]">Target: {apiBaseUrl}</p>
          </div>
          <StatusBadge tone="error">API Offline</StatusBadge>
        </div>

        <ErrorNotice
          title="Unable to reach Tixcraft API"
          message={message}
          onRetry={() => void refetch()}
          retrying={isFetching}
        />
      </section>
    );
  }

  const isDbUp = data.readiness.ok;

  return (
    <section
      aria-label="Backend connectivity status"
      className="rounded-2xl border border-[var(--tix-border)] bg-[var(--tix-surface)] p-5 shadow-xs sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h3 className="text-lg font-semibold">Backend connectivity</h3>
          <p className="text-xs text-[var(--tix-muted)]">Target: {apiBaseUrl}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge tone="success">API Online</StatusBadge>
          <StatusBadge tone={isDbUp ? 'success' : 'error'}>
            {isDbUp ? 'Database Ready' : 'Database Unavailable'}
          </StatusBadge>
        </div>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-[var(--tix-border)] bg-[var(--tix-bg)] p-4">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Activity className="h-4 w-4 text-[var(--tix-primary-text)]" aria-hidden="true" />
            <span>GET /api/health</span>
          </div>
          <pre className="mt-2 overflow-x-auto text-xs text-[var(--tix-muted)]">
            {JSON.stringify(data.health, null, 2)}
          </pre>
        </div>

        <div className="rounded-xl border border-[var(--tix-border)] bg-[var(--tix-bg)] p-4">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Database className="h-4 w-4 text-[var(--tix-primary-text)]" aria-hidden="true" />
            <span>GET /api/health/ready</span>
          </div>
          {data.readiness.ok ? (
            <pre className="mt-2 overflow-x-auto text-xs text-[var(--tix-muted)]">
              {JSON.stringify(data.readiness.payload, null, 2)}
            </pre>
          ) : (
            <div className="mt-2 space-y-1 text-xs text-[var(--tix-error)]">
              <p className="font-semibold">
                {data.readiness.statusCode} {data.readiness.code}
              </p>
              <p>{data.readiness.message}</p>
            </div>
          )}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--tix-border)] pt-4">
        <p className="text-xs text-[var(--tix-muted)]">
          Verified via live API request at {new Date(data.checkedAt).toLocaleTimeString()}
        </p>
        <Button variant="secondary" onClick={() => void refetch()} disabled={isFetching}>
          <RefreshCw
            className={isFetching ? 'h-4 w-4 animate-spin' : 'h-4 w-4'}
            aria-hidden="true"
          />
          <span>{isFetching ? 'Refreshing...' : 'Retry connection'}</span>
        </Button>
      </div>
    </section>
  );
}

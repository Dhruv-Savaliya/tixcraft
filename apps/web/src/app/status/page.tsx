import { HealthStatusCard } from '@/features/health/health-status-card';

export default function StatusPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-4xl font-semibold">System status</h1>
      <HealthStatusCard />
    </div>
  );
}

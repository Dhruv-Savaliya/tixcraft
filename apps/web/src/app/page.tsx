import { HealthStatusCard } from '@/features/health/health-status-card';
import { HomeHero } from '@/features/home/home-hero';

export default function HomePage() {
  return (
    <div className="space-y-14">
      <HomeHero />

      <section aria-labelledby="status-heading" className="space-y-3">
        <h2 id="status-heading" className="text-2xl font-semibold">
          System status
        </h2>
        <HealthStatusCard />
      </section>
    </div>
  );
}

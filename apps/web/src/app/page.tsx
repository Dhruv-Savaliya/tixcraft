import { HomeHero } from '@/features/home/home-hero';
import { HomeSections } from '@/features/home/home-sections';

export default function HomePage() {
  return (
    <div className="space-y-20">
      <HomeHero />
      <HomeSections />
    </div>
  );
}

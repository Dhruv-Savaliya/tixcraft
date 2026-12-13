import { HomeHero } from '@/features/home/home-hero';
import { HomeUpcoming } from '@/features/home/home-upcoming';
import { HomeSections } from '@/features/home/home-sections';

export default function HomePage() {
  return (
    <div className="space-y-20">
      <HomeHero />
      <HomeUpcoming />
      <HomeSections />
    </div>
  );
}

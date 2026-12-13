import { cn } from '@/lib/cn';

/** Small, stable string hash so a category always gets the same artwork. */
function hash(text: string): number {
  let h = 0;
  for (const char of text.toLowerCase()) h = (h * 31 + char.charCodeAt(0)) >>> 0;
  return h;
}

/** Hand-picked hues for common categories; anything else is derived from its name. */
const HUES: Record<string, number> = {
  music: 262,
  conference: 215,
  sports: 150,
  comedy: 25,
  theatre: 340,
  workshop: 190,
  festival: 305,
};

const MOTIFS = ['rings', 'stripes', 'dots', 'waves'] as const;

/**
 * Original, generated artwork for an event category. It is illustrative, not photography of the
 * event, and is hidden from assistive technology (the category is also written as text).
 */
export function CategoryArt({ category, className }: { category: string; className?: string }) {
  const key = category.trim().toLowerCase();
  const seed = hash(key);
  const hue = HUES[key] ?? seed % 360;
  const motif = MOTIFS[seed % MOTIFS.length];
  return (
    <div
      aria-hidden="true"
      data-category-art={key}
      className={cn('relative overflow-hidden', className)}
      style={{
        background: `linear-gradient(135deg, hsl(${hue} 55% 34%), hsl(${(hue + 45) % 360} 60% 20%))`,
      }}
    >
      <svg className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid slice">
        <defs>
          <pattern
            id={`m-${motif}`}
            width="28"
            height="28"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(20)"
          >
            {motif === 'dots' && <circle cx="14" cy="14" r="3" fill="#fff" fillOpacity="0.16" />}
            {motif === 'stripes' && <rect width="10" height="28" fill="#fff" fillOpacity="0.1" />}
            {motif === 'rings' && (
              <circle cx="14" cy="14" r="9" fill="none" stroke="#fff" strokeOpacity="0.16" />
            )}
            {motif === 'waves' && (
              <path
                d="M0 14 Q7 4 14 14 T28 14"
                fill="none"
                stroke="#fff"
                strokeOpacity="0.16"
                strokeWidth="2"
              />
            )}
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#m-${motif})`} />
      </svg>
    </div>
  );
}

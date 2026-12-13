import { Heart } from 'lucide-react';
import { cn } from '@/lib/cn';

interface SaveButtonProps {
  name: string;
  saved: boolean;
  onToggle: () => void;
  className?: string;
}

/** Bookmark toggle. State is spoken via aria-pressed, never by colour alone (filled icon too). */
export function SaveButton({ name, saved, onToggle, className }: SaveButtonProps) {
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={`Save ${name}`}
      onClick={onToggle}
      className={cn(
        'inline-flex size-11 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-sm transition-transform hover:bg-black/50 active:scale-95',
        className,
      )}
    >
      <Heart className={cn('size-5', saved && 'fill-current')} aria-hidden="true" />
    </button>
  );
}

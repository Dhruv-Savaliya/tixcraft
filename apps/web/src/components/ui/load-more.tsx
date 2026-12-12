import { Button } from './button';

interface LoadMoreProps {
  hasMore: boolean;
  loading: boolean;
  onClick: () => void;
}

/** Shared "next page" control for every server-paginated list. Hidden on the last page. */
export function LoadMore({ hasMore, loading, onClick }: LoadMoreProps) {
  if (!hasMore) {
    return null;
  }
  return (
    <div className="flex justify-center pt-2">
      <Button variant="secondary" onClick={onClick} disabled={loading} aria-busy={loading}>
        {loading ? 'Loading…' : 'Load more'}
      </Button>
    </div>
  );
}

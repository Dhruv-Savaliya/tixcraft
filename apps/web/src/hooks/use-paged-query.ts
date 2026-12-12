import { useInfiniteQuery, type QueryKey } from '@tanstack/react-query';
import type { Page } from '@/lib/api-client';

interface PagedQueryOptions<T> {
  queryKey: QueryKey;
  /** Fetches one page from the server; the cursor is undefined for the first page. */
  fetchPage: (cursor: string | undefined) => Promise<Page<T>>;
  enabled?: boolean;
}

/**
 * Server-side pagination for any list endpoint that returns an array plus X-Next-Cursor.
 * The client never slices data: each "Load more" asks the API for the next page.
 */
export function usePagedQuery<T>({ queryKey, fetchPage, enabled }: PagedQueryOptions<T>) {
  const query = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam }) => fetchPage(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor,
    ...(enabled !== undefined && { enabled }),
  });
  return {
    items: query.data?.pages.flatMap((page) => page.items),
    hasMore: query.hasNextPage,
    loadMore: () => void query.fetchNextPage(),
    loadingMore: query.isFetchNextPageError ? false : query.isFetchingNextPage,
    isPending: query.isPending,
    isError: query.isError,
    error: query.error,
    isFetching: query.isFetching,
    refetch: query.refetch,
  };
}

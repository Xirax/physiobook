import type { UseQueryResult } from '@tanstack/react-query';

export type QueryView<Data> =
  | { status: 'pending' }
  | { status: 'error'; onRetry: () => void }
  | { status: 'success'; data: Data }
  /** A refetch failed, so `data` is what was loaded before it. */
  | { status: 'stale'; data: Data; onRetry: () => void };

/** Keyed on whether data is cached, not on the query's status, so a failed refetch keeps the view. */
export function queryView<Data>(
  query: Pick<UseQueryResult<Data>, 'data' | 'isError' | 'refetch'>,
): QueryView<Data> {
  const onRetry = () => {
    void query.refetch();
  };

  if (query.data === undefined) {
    return query.isError ? { status: 'error', onRetry } : { status: 'pending' };
  }

  return query.isError
    ? { status: 'stale', data: query.data, onRetry }
    : { status: 'success', data: query.data };
}

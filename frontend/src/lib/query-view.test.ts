import { describe, expect, it, vi } from 'vitest';

import { queryView } from './query-view';

const query = (data: string[] | undefined, isError: boolean) => ({
  data,
  isError,
  refetch: vi.fn(() => Promise.resolve()) as never,
});

describe('queryView', () => {
  it('Is pending before the first answer', () => {
    expect(queryView(query(undefined, false))).toEqual({ status: 'pending' });
  });

  it('Is an error with a retry when the first fetch fails', () => {
    const failed = query(undefined, true);
    const view = queryView(failed);

    expect(view.status).toBe('error');
    if (view.status === 'error') view.onRetry();
    expect(failed.refetch).toHaveBeenCalledOnce();
  });

  it('Carries the data on success', () => {
    expect(queryView(query(['a'], false))).toEqual({ status: 'success', data: ['a'] });
  });

  it('Keeps the earlier data when a refetch fails', () => {
    expect(queryView(query(['a'], true))).toEqual({
      status: 'stale',
      data: ['a'],
      onRetry: expect.any(Function),
    });
  });
});

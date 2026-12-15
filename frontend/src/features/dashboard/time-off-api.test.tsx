import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { providersWith } from '../../../tests/with-api';
import { TIME_OFF_PATH, useBookTimeOff, useRemoveTimeOff, useTimeOffList } from './time-off-api';
import { useWorkload, WORKLOAD_PATH } from './workload-api';

const request = { start: '2026-11-02T08:00:00.000Z', end: '2026-11-02T11:30:00.000Z' };

describe('useBookTimeOff', () => {
  it('POSTs the range and refetches the workload, whose capacity it changed', async () => {
    const providers = providersWith((path) =>
      path === TIME_OFF_PATH
        ? { id: '2d9f9b2e-5c74-4e3f-8b65-8f3b2b8d1c32', ...request, note: null }
        : [],
    );
    const { result } = renderHook(
      () => ({
        workload: useWorkload({ from: '2026-11-02', to: '2026-11-15', granularity: 'day' }),
        book: useBookTimeOff(),
      }),
      { wrapper: providers.wrapper },
    );
    await waitFor(() => {
      expect(result.current.workload.data).toBeDefined();
    });

    await result.current.book.mutateAsync(request);

    expect(providers.request).toHaveBeenCalledWith(
      TIME_OFF_PATH,
      expect.objectContaining({ method: 'POST', body: request }),
    );
    await waitFor(() => {
      expect(
        providers.request.mock.calls.filter(([path]) => path.startsWith(WORKLOAD_PATH)),
      ).toHaveLength(2);
    });
  });
});

describe('useRemoveTimeOff', () => {
  const id = '2d9f9b2e-5c74-4e3f-8b65-8f3b2b8d1c32';

  it('DELETEs the time off and refetches the list and the workload', async () => {
    const providers = providersWith(() => []);
    const { result } = renderHook(
      () => ({
        list: useTimeOffList(),
        workload: useWorkload({ from: '2026-11-02', to: '2026-11-15', granularity: 'day' }),
        remove: useRemoveTimeOff(),
      }),
      { wrapper: providers.wrapper },
    );
    await waitFor(() => {
      expect(result.current.list.data).toEqual([]);
      expect(result.current.workload.data).toEqual([]);
    });

    await result.current.remove.mutateAsync(id);

    const paths = () => providers.request.mock.calls.map(([path]) => path);
    expect(providers.request).toHaveBeenCalledWith(
      `${TIME_OFF_PATH}/${id}`,
      expect.objectContaining({ method: 'DELETE' }),
    );
    await waitFor(() => {
      expect(paths().filter((path) => path === TIME_OFF_PATH)).toHaveLength(2);
      expect(paths().filter((path) => path.startsWith(WORKLOAD_PATH))).toHaveLength(2);
    });
  });
});

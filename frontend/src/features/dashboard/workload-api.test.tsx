import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { providersWith } from '../../../tests/with-api';
import { useWorkload, WORKLOAD_PATH } from './workload-api';

describe('useWorkload', () => {
  it('Asks for the range and granularity', async () => {
    const { request, wrapper } = providersWith(() => []);

    const { result } = renderHook(
      () => useWorkload({ from: '2026-11-02', to: '2026-11-15', granularity: 'day' }),
      { wrapper },
    );

    await waitFor(() => {
      expect(result.current.data).toEqual([]);
    });
    expect(request).toHaveBeenCalledWith(
      `${WORKLOAD_PATH}?from=2026-11-02&to=2026-11-15&granularity=day`,
      expect.anything(),
    );
  });
});

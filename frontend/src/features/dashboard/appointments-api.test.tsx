import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { providersWith } from '../../../tests/with-api';
import { ADMIN_APPOINTMENTS_PATH, useAdminAppointments } from './appointments-api';

describe('useAdminAppointments', () => {
  it('Asks for upcoming appointments with only the status', async () => {
    const { request, wrapper } = providersWith(() => []);

    const { result } = renderHook(() => useAdminAppointments({ status: 'active' }), { wrapper });

    await waitFor(() => {
      expect(result.current.data).toEqual([]);
    });
    expect(request).toHaveBeenCalledWith(
      `${ADMIN_APPOINTMENTS_PATH}?status=active`,
      expect.anything(),
    );
  });

  it('Sends the range when one is given', async () => {
    const { request, wrapper } = providersWith(() => []);

    renderHook(
      () => useAdminAppointments({ from: '2026-10-01', to: '2026-10-31', status: 'any' }),
      { wrapper },
    );

    await waitFor(() => {
      expect(request).toHaveBeenCalledWith(
        `${ADMIN_APPOINTMENTS_PATH}?from=2026-10-01&to=2026-10-31&status=any`,
        expect.anything(),
      );
    });
  });

  it('Fetches nothing for a filter that does not validate', () => {
    const { request, wrapper } = providersWith(() => []);

    const { result } = renderHook(() => useAdminAppointments(null), { wrapper });

    expect(result.current.isPending).toBe(true);
    expect(request).not.toHaveBeenCalled();
  });
});

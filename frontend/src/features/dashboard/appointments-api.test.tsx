import { errorCodes } from '@physiobook/shared';
import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { providersWith } from '../../../tests/with-api';
import { ApiError } from '../../lib/api-client';
import {
  ADMIN_APPOINTMENTS_PATH,
  hardCancelPath,
  useAdminAppointments,
  useHardCancelAppointment,
} from './appointments-api';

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

describe('useHardCancelAppointment', () => {
  const id = '0b7e7f0c-3a52-4c1e-8f43-6d1f0f6b9a10';
  const cancelled = {
    id,
    start: '2026-11-02T08:00:00.000Z',
    end: '2026-11-02T09:00:00.000Z',
    status: 'cancelled_by_admin',
  };

  const renderLoaded = async (cancel: () => unknown) => {
    const providers = providersWith((path) => (path === hardCancelPath(id) ? cancel() : []));
    const hook = renderHook(
      () => ({
        list: useAdminAppointments({ status: 'active' }),
        cancel: useHardCancelAppointment(),
      }),
      { wrapper: providers.wrapper },
    );
    await waitFor(() => {
      expect(hook.result.current.list.data).toBeDefined();
    });

    const listFetches = () =>
      providers.request.mock.calls.filter(([path]) =>
        path.startsWith(`${ADMIN_APPOINTMENTS_PATH}?`),
      ).length;

    return { ...providers, ...hook, listFetches };
  };

  it('POSTs to the appointment’s cancel path and refetches the list', async () => {
    const { request, result, listFetches } = await renderLoaded(() => cancelled);

    await expect(result.current.cancel.mutateAsync(id)).resolves.toEqual(cancelled);

    expect(request).toHaveBeenCalledWith(
      hardCancelPath(id),
      expect.objectContaining({ method: 'POST' }),
    );
    await waitFor(() => {
      expect(listFetches()).toBe(2);
    });
  });

  it('Refetches the list when the cancel is refused', async () => {
    const { result, listFetches } = await renderLoaded(() => {
      throw new ApiError(409, { code: errorCodes.ALREADY_CANCELLED, message: 'Already cancelled' });
    });

    await expect(result.current.cancel.mutateAsync(id)).rejects.toBeInstanceOf(ApiError);

    await waitFor(() => {
      expect(listFetches()).toBe(2);
    });
  });
});

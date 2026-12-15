import { errorCodes } from '@physiobook/shared';
import type { MyAppointmentsResponse } from '@physiobook/shared';
import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { providersWith } from '../../../tests/with-api';
import { ApiError } from '../../lib/api-client';
import {
  cancelPath,
  LIST_CHANGE_MARGIN_MS,
  MY_APPOINTMENTS_PATH,
  useCancelMyAppointment,
  useMyAppointments,
} from './my-appointments-api';

const id = '0b7e7f0c-3a52-4c1e-8f43-6d1f0f6b9a10';
const empty: MyAppointmentsResponse = { upcoming: [], past: [] };

describe('useMyAppointments', () => {
  it('Loads the patient’s own appointments', async () => {
    const { request, wrapper } = providersWith(() => empty);

    const { result } = renderHook(() => useMyAppointments(), { wrapper });

    await waitFor(() => {
      expect(result.current.data).toEqual(empty);
    });
    expect(request).toHaveBeenCalledWith(MY_APPOINTMENTS_PATH, expect.anything());
  });
});

describe('useMyAppointments while the page stays open', () => {
  const NOW = new Date('2026-11-02T08:00:00.000Z');
  const list: MyAppointmentsResponse = {
    upcoming: [
      {
        id,
        start: '2026-11-03T09:00:00.000Z',
        end: '2026-11-03T10:00:00.000Z',
        status: 'active',
        can_cancel: true,
        cancellable_until: '2026-11-02T09:00:00.000Z',
      },
    ],
    past: [],
  };

  afterEach(() => {
    vi.useRealTimers();
  });

  it('Refetches once the next cutoff has passed, and not before', async () => {
    vi.useFakeTimers({ now: NOW, shouldAdvanceTime: true });
    const { request, wrapper } = providersWith(() => list);
    const fetches = () =>
      request.mock.calls.filter(([path]) => path === MY_APPOINTMENTS_PATH).length;

    renderHook(() => useMyAppointments(), { wrapper });
    await waitFor(() => {
      expect(fetches()).toBe(1);
    });

    await vi.advanceTimersByTimeAsync(3_600_000);
    expect(fetches()).toBe(1);

    await vi.advanceTimersByTimeAsync(LIST_CHANGE_MARGIN_MS);
    await waitFor(() => {
      expect(fetches()).toBe(2);
    });
  });
});

describe('useCancelMyAppointment', () => {
  const cancelled = {
    id,
    start: '2026-11-04T08:00:00.000Z',
    end: '2026-11-04T09:00:00.000Z',
    status: 'cancelled',
  };

  const renderLoaded = async (cancel: () => unknown) => {
    const providers = providersWith((path) => (path === cancelPath(id) ? cancel() : empty));
    const hook = renderHook(
      () => ({ list: useMyAppointments(), cancel: useCancelMyAppointment() }),
      { wrapper: providers.wrapper },
    );
    await waitFor(() => {
      expect(hook.result.current.list.data).toBeDefined();
    });

    const listFetches = () =>
      providers.request.mock.calls.filter(([path]) => path === MY_APPOINTMENTS_PATH).length;

    return { ...providers, ...hook, listFetches };
  };

  it('DELETEs the appointment and refetches the list', async () => {
    const { request, result, listFetches } = await renderLoaded(() => cancelled);

    await expect(result.current.cancel.mutateAsync(id)).resolves.toEqual(cancelled);

    expect(request).toHaveBeenCalledWith(
      cancelPath(id),
      expect.objectContaining({ method: 'DELETE' }),
    );
    await waitFor(() => {
      expect(listFetches()).toBe(2);
    });
  });

  it('Refetches the list when the cancel is refused', async () => {
    const { result, listFetches } = await renderLoaded(() => {
      throw new ApiError(422, { code: errorCodes.CANCELLATION_CUTOFF_PASSED, message: 'Too late' });
    });

    await expect(result.current.cancel.mutateAsync(id)).rejects.toBeInstanceOf(ApiError);

    await waitFor(() => {
      expect(listFetches()).toBe(2);
    });
  });
});

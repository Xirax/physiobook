import { appointmentSchema, myAppointmentsResponseSchema } from '@physiobook/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { useApi } from '../auth/useAuth';
import { APPOINTMENTS_PATH } from '../booking/booking-api';
import { nextListChange } from './next-appointment';

export const MY_APPOINTMENTS_PATH = `${APPOINTMENTS_PATH}/me`;

export const myAppointmentKeys = {
  all: ['my-appointments'],
} as const;

// Past the boundary, so the server's clock has crossed it too.
export const LIST_CHANGE_MARGIN_MS = 1000;

// setTimeout overflows past this and would fire at once.
const MAX_TIMEOUT_MS = 2_147_483_647;

export const cancelPath = (id: string) => `${APPOINTMENTS_PATH}/${id}`;

/**
 * Refetches by itself when the list's next start or cutoff passes, so a page
 * left open never offers a Cancel the server would refuse.
 */
export function useMyAppointments() {
  const api = useApi();

  const query = useQuery({
    queryKey: myAppointmentKeys.all,
    queryFn: ({ signal }) =>
      api.request(MY_APPOINTMENTS_PATH, { schema: myAppointmentsResponseSchema, signal }),
  });

  const { data, dataUpdatedAt, refetch } = query;

  useEffect(() => {
    if (data === undefined) return;

    const change = nextListChange(data.upcoming, Date.now());

    if (change === undefined) return;

    const timer = setTimeout(
      () => {
        void refetch();
      },
      Math.min(change - Date.now() + LIST_CHANGE_MARGIN_MS, MAX_TIMEOUT_MS),
    );

    return () => {
      clearTimeout(timer);
    };
    // An unchanged refetch keeps the same `data`; `dataUpdatedAt` still re-arms the timer.
  }, [data, dataUpdatedAt, refetch]);

  return query;
}

/** Refetches the list either way: a refusal means the list the patient saw was stale. */
export function useCancelMyAppointment() {
  const api = useApi();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) =>
      api.request(cancelPath(id), { method: 'DELETE', schema: appointmentSchema }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: myAppointmentKeys.all }),
  });
}

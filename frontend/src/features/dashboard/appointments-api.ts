import { adminAppointmentsResponseSchema, appointmentSchema } from '@physiobook/shared';
import type { AdminAppointmentsQuery } from '@physiobook/shared';
import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useApi } from '../auth/useAuth';
import { workloadKeys } from './workload-api';

export const ADMIN_APPOINTMENTS_PATH = '/admin/appointments';

export const appointmentKeys = {
  all: ['admin-appointments'],
  list: (query: AdminAppointmentsQuery | null) => ['admin-appointments', query],
} as const;

const searchOf = ({ from, to, status }: AdminAppointmentsQuery): string =>
  new URLSearchParams({
    ...(from === undefined ? {} : { from }),
    ...(to === undefined ? {} : { to }),
    status,
  }).toString();

/** `null` is a filter that does not validate yet, so nothing is fetched. */
export function useAdminAppointments(query: AdminAppointmentsQuery | null) {
  const api = useApi();

  return useQuery({
    queryKey: appointmentKeys.list(query),
    queryFn:
      query === null
        ? skipToken
        : ({ signal }) =>
            api.request(`${ADMIN_APPOINTMENTS_PATH}?${searchOf(query)}`, {
              schema: adminAppointmentsResponseSchema,
              signal,
            }),
  });
}

export const hardCancelPath = (id: string) => `${ADMIN_APPOINTMENTS_PATH}/${id}/cancel`;

/** Refetches the lists and the workload either way: a refusal means they were stale. */
export function useHardCancelAppointment() {
  const api = useApi();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) =>
      api.request(hardCancelPath(id), { method: 'POST', schema: appointmentSchema }),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: appointmentKeys.all }),
        queryClient.invalidateQueries({ queryKey: workloadKeys.all }),
      ]),
  });
}

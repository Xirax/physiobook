import { adminAppointmentsResponseSchema } from '@physiobook/shared';
import type { AdminAppointmentsQuery } from '@physiobook/shared';
import { skipToken, useQuery } from '@tanstack/react-query';

import { useApi } from '../auth/useAuth';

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

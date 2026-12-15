import { appointmentSchema, myAppointmentsResponseSchema } from '@physiobook/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useApi } from '../auth/useAuth';
import { APPOINTMENTS_PATH } from '../booking/booking-api';

export const MY_APPOINTMENTS_PATH = `${APPOINTMENTS_PATH}/me`;

export const myAppointmentKeys = {
  all: ['my-appointments'],
} as const;

export const cancelPath = (id: string) => `${APPOINTMENTS_PATH}/${id}`;

export function useMyAppointments() {
  const api = useApi();

  return useQuery({
    queryKey: myAppointmentKeys.all,
    queryFn: ({ signal }) =>
      api.request(MY_APPOINTMENTS_PATH, { schema: myAppointmentsResponseSchema, signal }),
  });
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

import { timeOffListResponseSchema, timeOffSchema } from '@physiobook/shared';
import type { CreateTimeOffRequest } from '@physiobook/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useApi } from '../auth/useAuth';
import { workloadKeys } from './workload-api';

export const TIME_OFF_PATH = '/time-off';

export const timeOffKeys = {
  all: ['time-off'],
} as const;

export function useTimeOffList() {
  const api = useApi();

  return useQuery({
    queryKey: timeOffKeys.all,
    queryFn: ({ signal }) =>
      api.request(TIME_OFF_PATH, { schema: timeOffListResponseSchema, signal }),
  });
}

/** Time off changes capacity, so the workload is refetched along with the list. */
export function useBookTimeOff() {
  const api = useApi();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (request: CreateTimeOffRequest) =>
      api.request(TIME_OFF_PATH, { method: 'POST', body: request, schema: timeOffSchema }),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: timeOffKeys.all }),
        queryClient.invalidateQueries({ queryKey: workloadKeys.all }),
      ]),
  });
}

export function useRemoveTimeOff() {
  const api = useApi();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => api.request(`${TIME_OFF_PATH}/${id}`, { method: 'DELETE' }),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: timeOffKeys.all }),
        queryClient.invalidateQueries({ queryKey: workloadKeys.all }),
      ]),
  });
}

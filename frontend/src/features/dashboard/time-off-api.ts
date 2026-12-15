import { timeOffSchema } from '@physiobook/shared';
import type { CreateTimeOffRequest } from '@physiobook/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useApi } from '../auth/useAuth';
import { workloadKeys } from './workload-api';

export const TIME_OFF_PATH = '/time-off';

export const timeOffKeys = {
  all: ['time-off'],
} as const;

/** Time off removes capacity, so the workload is refetched along with the list. */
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

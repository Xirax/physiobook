import { workloadResponseSchema } from '@physiobook/shared';
import type { WorkloadQuery } from '@physiobook/shared';
import { useQuery } from '@tanstack/react-query';

import { useApi } from '../auth/useAuth';

export const WORKLOAD_PATH = '/admin/workload';

export const workloadKeys = {
  all: ['workload'],
  range: (query: WorkloadQuery) => ['workload', query],
} as const;

export function useWorkload(query: WorkloadQuery) {
  const api = useApi();

  return useQuery({
    queryKey: workloadKeys.range(query),
    queryFn: ({ signal }) =>
      api.request(`${WORKLOAD_PATH}?${new URLSearchParams(query).toString()}`, {
        schema: workloadResponseSchema,
        signal,
      }),
  });
}

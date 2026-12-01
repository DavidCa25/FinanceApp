import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useContainer } from '@/composition/container-context';
import { queryKeys } from '@/shared/data/query-keys';
import { unwrap } from '@/shared/data/result-query';
import { onBackOnline } from '@/shared/platform/connectivity';

/** Lo que se registró sin señal y espera subir. */
export const usePendingUploads = () => {
  const { offline } = useContainer();
  return useQuery({ queryKey: queryKeys.offline, queryFn: () => offline.pending.execute() });
};

/** Sube la bandeja de salida al abrir la app y cada vez que vuelve el internet. */
export const useOfflineSync = () => {
  const { offline } = useContainer();
  const queryClient = useQueryClient();
  useEffect(() => {
    const flush = async () => {
      const uploaded = await unwrap(offline.flush.execute()).catch(() => 0);
      await queryClient.invalidateQueries({ queryKey: queryKeys.offline });
      if (uploaded > 0) await queryClient.invalidateQueries({ queryKey: queryKeys.transactions });
    };
    void flush();
    return onBackOnline(() => void flush());
  }, [offline, queryClient]);
};

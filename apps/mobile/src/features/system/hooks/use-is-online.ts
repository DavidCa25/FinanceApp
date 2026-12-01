import { useEffect, useState } from 'react';
import { isOnline, onConnectivityChange } from '@/shared/platform/connectivity';

/** Si hay internet en este momento; se actualiza al perder o recuperar la señal. */
export const useIsOnline = (): boolean => {
  const [online, setOnline] = useState(isOnline);
  useEffect(() => onConnectivityChange(setOnline), []);
  return online;
};

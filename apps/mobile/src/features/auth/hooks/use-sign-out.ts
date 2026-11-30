import { useCallback, useState } from 'react';
import { useContainer } from '@/composition/container-context';

export const useSignOut = () => {
  const { auth } = useContainer();
  const [isSigningOut, setIsSigningOut] = useState(false);

  const signOut = useCallback(async () => {
    setIsSigningOut(true);
    await auth.signOut.execute();
    setIsSigningOut(false);
  }, [auth.signOut]);

  return { signOut, isSigningOut };
};

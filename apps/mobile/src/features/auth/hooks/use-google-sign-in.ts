import { useCallback, useState } from 'react';
import { useContainer } from '@/composition/container-context';

const SIGN_IN_ERROR_MESSAGE = 'No pudimos conectar con Google. Intenta de nuevo.';

/** Estado de la pantalla de login: inicia sesión con Google y expone carga y error. */
export const useGoogleSignIn = () => {
  const { auth } = useContainer();
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const signIn = useCallback(async () => {
    setIsSigningIn(true);
    setErrorMessage(null);
    const result = await auth.signInWithGoogle.execute();
    if (!result.ok) {
      setErrorMessage(SIGN_IN_ERROR_MESSAGE);
      setIsSigningIn(false);
    }
  }, [auth.signInWithGoogle]);

  return { signIn, isSigningIn, errorMessage };
};

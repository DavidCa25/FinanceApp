import { useCallback, useEffect, useState } from 'react';
import { useContainer } from '@/composition/container-context';
import { clearAuthCallbackParams, readAuthCallbackParams } from '@/shared/platform/auth-callback';
import { authCallbackProblem } from '../auth-callback-problem';

const SIGN_IN_ERROR_MESSAGE = 'No pudimos conectar con Google. Intenta de nuevo.';

const callbackError = (): string | null => {
  const problem = authCallbackProblem(readAuthCallbackParams());
  return problem ? `${problem.message} (${problem.code})` : null;
};

/**
 * Estado de la pantalla de login: inicia sesión con Google y expone carga y error,
 * incluido el error con el que Google pudo haber regresado.
 */
export const useGoogleSignIn = () => {
  const { auth } = useContainer();
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(callbackError);

  useEffect(() => {
    if (errorMessage) clearAuthCallbackParams();
  }, [errorMessage]);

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

import { StatusScreen } from '@nido/ui';
import { strings } from '../strings';

/** Error inesperado dentro de la app: no deja la pantalla en blanco y da una salida. */
export function CrashScreen({
  error,
  onRetry,
  onHome,
}: {
  readonly error: Error;
  readonly onRetry: () => void;
  readonly onHome: () => void;
}) {
  return (
    <StatusScreen
      icon="alert"
      tone="danger"
      title={strings.crash.title}
      body={strings.crash.body}
      detail={strings.crash.detail(error.message)}
      primary={{ label: strings.crash.retry, onPress: onRetry }}
      secondary={{ label: strings.crash.home, onPress: onHome }}
    />
  );
}

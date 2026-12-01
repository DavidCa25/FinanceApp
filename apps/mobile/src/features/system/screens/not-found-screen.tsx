import { StatusScreen } from '@nido/ui';
import { strings } from '../strings';

/** 404: enlace roto o pantalla que ya no existe. */
export function NotFoundScreen({
  onHome,
  onBack,
}: {
  readonly onHome: () => void;
  readonly onBack?: () => void;
}) {
  return (
    <StatusScreen
      icon="compass"
      title={strings.notFound.title}
      body={strings.notFound.body}
      primary={{ label: strings.notFound.home, onPress: onHome }}
      {...(onBack ? { secondary: { label: strings.notFound.back, onPress: onBack } } : {})}
    />
  );
}

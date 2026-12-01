import { Button, Screen, ScreenHeader, Section } from '@nido/ui';
import { useSignOut } from '@/features/auth';
import { YourDataSection } from '@/features/closing';
import { ThemePreferenceSelector } from '../components/theme-preference-selector';
import { VisualStyleSelector } from '../components/visual-style-selector';
import { strings } from '../strings';

export function SettingsScreen({ onBack }: { readonly onBack: () => void }) {
  const { signOut, isSigningOut } = useSignOut();
  return (
    <Screen>
      <ScreenHeader title={strings.settings.title} onBack={onBack} />
      <Section title={strings.settings.appearance}>
        <ThemePreferenceSelector />
        <VisualStyleSelector />
      </Section>
      <Button
        label={strings.settings.signOut}
        icon="logout"
        variant="secondary"
        onPress={signOut}
        loading={isSigningOut}
        fullWidth
      />
      <YourDataSection />
    </Screen>
  );
}

import { Button, Icon, Logo, Screen, Stack, Surface, Text } from '@nido/ui';
import { useGoogleSignIn } from '../hooks/use-google-sign-in';
import { strings } from '../strings';

const highlights = [
  {
    icon: 'bolt',
    title: strings.highlights.automatic.title,
    body: strings.highlights.automatic.body,
  },
  { icon: 'goal', title: strings.highlights.goals.title, body: strings.highlights.goals.body },
  { icon: 'couple', title: strings.highlights.couple.title, body: strings.highlights.couple.body },
] as const;

export function LoginScreen() {
  const { signIn, isSigningIn, errorMessage } = useGoogleSignIn();

  return (
    <Screen>
      <Stack gap="xl" grow justify="space-between">
        <Stack gap="xl">
          <Logo size={44} withWordmark />
          <Text variant="hero" accessibilityRole="header">
            {strings.headline}
          </Text>
          <Stack gap="md">
            {highlights.map((item) => (
              <Stack key={item.title} direction="row" gap="sm" align="flex-start">
                <Surface tone="raised" radius="md" padding="xs">
                  <Icon name={item.icon} />
                </Surface>
                <Stack gap="xxs" fill>
                  <Text variant="bodyStrong">{item.title}</Text>
                  <Text variant="caption" tone="textSecondary">
                    {item.body}
                  </Text>
                </Stack>
              </Stack>
            ))}
          </Stack>
        </Stack>

        <Stack gap="sm">
          {errorMessage ? (
            <Surface tone="danger" radius="md">
              <Text tone="danger" accessibilityRole="alert">
                {errorMessage}
              </Text>
            </Surface>
          ) : null}
          <Button
            label={strings.signInWithGoogle}
            onPress={signIn}
            loading={isSigningIn}
            fullWidth
          />
          <Text variant="caption" tone="textSecondary" align="center">
            {strings.privacyNote}
          </Text>
        </Stack>
      </Stack>
    </Screen>
  );
}

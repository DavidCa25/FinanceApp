import type { AuthUser } from '@nido/application';
import { Avatar, Button, Logo, Screen, Stack, Surface, Text } from '@nido/ui';
import { useSignOut } from '@/features/auth';
import { ThemePreferenceSelector } from '@/features/settings';
import { strings } from '../strings';

const firstName = (displayName: string): string => displayName.split(' ')[0] ?? displayName;

export function HomeScreen({ user }: { readonly user: AuthUser }) {
  const { signOut, isSigningOut } = useSignOut();

  return (
    <Screen>
      <Stack direction="row" align="center" justify="space-between">
        <Stack direction="row" gap="sm" align="center">
          <Avatar
            name={user.displayName}
            {...(user.avatarUrl ? { imageUrl: user.avatarUrl } : {})}
          />
          <Text variant="heading" accessibilityRole="header">
            {strings.greeting(firstName(user.displayName))}
          </Text>
        </Stack>
        <Logo size={32} />
      </Stack>

      <Surface tone="emphasis" radius="xxl" padding="lg">
        <Stack gap="xs">
          <Text variant="label" tone="accent">
            {strings.ready.label}
          </Text>
          <Text variant="title" tone="onEmphasis">
            {strings.ready.title}
          </Text>
          <Text tone="onEmphasis">{strings.ready.body}</Text>
        </Stack>
      </Surface>

      <Stack gap="xs">
        <Text variant="label" tone="textSecondary">
          {strings.appearance}
        </Text>
        <ThemePreferenceSelector />
      </Stack>

      <Button
        label={strings.signOut}
        icon="logout"
        variant="secondary"
        onPress={signOut}
        loading={isSigningOut}
        fullWidth
      />
    </Screen>
  );
}

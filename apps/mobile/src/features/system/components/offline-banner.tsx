import { Icon, Stack, Surface, Text } from '@nido/ui';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useIsOnline } from '../hooks/use-is-online';
import { strings } from '../strings';

const SIDE_GUTTER = 16;

/** Franja flotante que avisa que no hay señal; desaparece sola al volver. */
export function OfflineBanner() {
  const online = useIsOnline();
  const insets = useSafeAreaInsets();
  if (online) return null;
  return (
    <View pointerEvents="none" style={[styles.overlay, { top: insets.top }]}>
      <Surface tone="raised" radius="md" padding="sm">
        <Stack direction="row" gap="xs" align="center">
          <Icon name="offline" size={18} />
          <Stack fill>
            <Text variant="caption" accessibilityRole="alert">
              {strings.offline.banner}
            </Text>
          </Stack>
        </Stack>
      </Surface>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { position: 'absolute', left: SIDE_GUTTER, right: SIDE_GUTTER, zIndex: 10 },
});

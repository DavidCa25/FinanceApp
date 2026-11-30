import { StyleSheet } from 'react-native';
import { Surface, type SurfaceTone } from '../primitives/surface';
import { Text, type TextTone } from '../primitives/text';

export type BadgeTone = 'neutral' | 'success' | 'danger';

const surfaceFor: Record<BadgeTone, SurfaceTone> = {
  neutral: 'raised',
  success: 'success',
  danger: 'danger',
};
const styles = StyleSheet.create({
  badge: { paddingHorizontal: 10, paddingVertical: 3 },
  label: { fontWeight: '600' },
});

const textFor: Record<BadgeTone, TextTone> = {
  neutral: 'textPrimary',
  success: 'success',
  danger: 'danger',
};

export function Badge({
  label,
  tone = 'neutral',
}: {
  readonly label: string;
  readonly tone?: BadgeTone;
}) {
  return (
    <Surface tone={surfaceFor[tone]} radius="pill" padding="none" style={styles.badge}>
      <Text variant="caption" tone={textFor[tone]} style={styles.label}>
        {label}
      </Text>
    </Surface>
  );
}

import { Image, StyleSheet, View } from 'react-native';
import { Text } from '../primitives/text';
import { type Theme, useThemedStyles } from '../theme';

export interface AvatarProps {
  readonly name: string;
  readonly imageUrl?: string;
  readonly size?: number;
}

const DEFAULT_AVATAR_SIZE = 40;

const initialOf = (name: string): string => name.trim().charAt(0).toUpperCase() || '?';

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    circle: {
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.inverse,
      overflow: 'hidden',
    },
  });

export function Avatar({ name, imageUrl, size = DEFAULT_AVATAR_SIZE }: AvatarProps) {
  const styles = useThemedStyles(createStyles);
  const dimensions = { width: size, height: size, borderRadius: size / 2 };
  return (
    <View style={[styles.circle, dimensions]} accessibilityLabel={name}>
      {imageUrl ? (
        <Image source={{ uri: imageUrl }} style={dimensions} />
      ) : (
        <Text variant="bodyStrong" tone="onInverse">
          {initialOf(name)}
        </Text>
      )}
    </View>
  );
}

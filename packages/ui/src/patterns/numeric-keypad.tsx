import { Pressable, StyleSheet } from 'react-native';
import { Icon } from '../primitives/icon';
import { Stack } from '../primitives/stack';
import { Text } from '../primitives/text';
import { type Theme, useThemedStyles } from '../theme';
import type { KeypadKey } from './keypad-input';

export { applyKeypadKey, type KeypadKey } from './keypad-input';

const ROWS: readonly (readonly KeypadKey[])[] = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['.', '0', 'delete'],
];
const KEY_HEIGHT = 56;

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    key: {
      flex: 1,
      height: KEY_HEIGHT,
      borderRadius: theme.materials.radius.control,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.materials.key,
    },
  });

export interface NumericKeypadProps {
  readonly onKey: (key: KeypadKey) => void;
}

/** Teclado numérico grande para capturar montos con una mano. */
export function NumericKeypad({ onKey }: NumericKeypadProps) {
  const styles = useThemedStyles(createStyles);
  return (
    <Stack gap="xs">
      {ROWS.map((row) => (
        <Stack key={row.join('')} direction="row" gap="xs">
          {row.map((key) => (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityLabel={key === 'delete' ? 'Borrar' : key === '.' ? 'Punto decimal' : key}
              onPress={() => onKey(key)}
              style={({ pressed }) => [styles.key, pressed && { opacity: 0.7 }]}
            >
              {key === 'delete' ? <Icon name="backspace" /> : <Text variant="title">{key}</Text>}
            </Pressable>
          ))}
        </Stack>
      ))}
    </Stack>
  );
}

import { Pressable } from 'react-native';
import { SwitchTrack } from '../components/switch';
import type { IconName } from '../primitives/icon-paths';
import { Text } from '../primitives/text';
import { useTheme } from '../theme';
import { FormRowFrame, FormRowLine, RowIcon } from './form-row';

export interface SwitchRowProps {
  /** Etiqueta de la fila; es el nombre del interruptor («Privado»). */
  readonly label: string;
  readonly value: boolean;
  readonly onChange: (value: boolean) => void;
  /** Explicación corta («Tu pareja no lo ve»). */
  readonly hint?: string;
  /** Ícono de la fila en la distribución apilada (Premium). */
  readonly icon?: IconName;
}

const PRESSED_OPACITY = 0.8;

/**
 * Fila de un `FormGroup` con un interruptor. Cristal: etiqueta gris e interruptor a la derecha.
 * Premium: ícono, etiqueta pequeña arriba y la explicación en negritas.
 */
export function SwitchRow({ label, value, onChange, hint, icon }: SwitchRowProps) {
  const { materials } = useTheme();
  const stacked = materials.layout.row === 'stacked';
  const leading = stacked && icon ? <RowIcon icon={icon} /> : null;
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      {...(hint ? { accessibilityHint: hint } : {})}
      onPress={() => onChange(!value)}
      style={({ pressed }) => (pressed ? { opacity: PRESSED_OPACITY } : null)}
    >
      {stacked && hint ? (
        <FormRowFrame label={label} leading={leading} trailing={<SwitchTrack on={value} />}>
          <Text variant="bodyStrong" numberOfLines={1}>
            {hint}
          </Text>
        </FormRowFrame>
      ) : (
        <FormRowLine label={label} leading={leading} hint={hint}>
          <SwitchTrack on={value} />
        </FormRowLine>
      )}
    </Pressable>
  );
}

import { Children, Fragment, isValidElement, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Surface } from '../primitives/surface';
import { type Theme, useThemedStyles } from '../theme';

export interface FormGroupProps {
  /** Filas del grupo (`TextRow`, `SelectRow`, `SegmentRow`, `SwitchRow`…); las nulas se omiten. */
  readonly children: ReactNode;
  readonly accessibilityLabel?: string;
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    group: { overflow: 'hidden' },
    divider: {
      height: StyleSheet.hairlineWidth,
      marginLeft: theme.spacing.md,
      backgroundColor: theme.materials.stroke,
    },
  });

/** Tarjeta agrupada estilo iOS: varias filas de formulario separadas por una línea fina. */
export function FormGroup({ children, accessibilityLabel }: FormGroupProps) {
  const styles = useThemedStyles(createStyles);
  const rows = Children.toArray(children).filter(isValidElement);
  return (
    <Surface
      padding="none"
      style={styles.group}
      {...(accessibilityLabel ? { accessibilityLabel } : {})}
    >
      {rows.map((row, index) => (
        <Fragment key={row.key ?? index}>
          {index > 0 ? <View style={styles.divider} /> : null}
          {row}
        </Fragment>
      ))}
    </Surface>
  );
}

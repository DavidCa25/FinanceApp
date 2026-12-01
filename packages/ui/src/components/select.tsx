import { type ComponentRef, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Icon } from '../primitives/icon';
import type { IconName } from '../primitives/icon-paths';
import { glassEffect } from '../primitives/material-effects';
import { Stack } from '../primitives/stack';
import { Text } from '../primitives/text';
import { type Theme, useTheme, useThemedStyles } from '../theme';
import { minTouchTarget } from '../tokens/scale';

export interface SelectOption<Value extends string> {
  readonly value: Value;
  readonly label: string;
  /** Ícono en un cuadro de color (categorías, cuentas…). */
  readonly icon?: IconName;
  /** Color del cuadro del ícono, en formato #RRGGBB. */
  readonly color?: string;
}

export interface SelectProps<Value extends string> {
  readonly options: readonly SelectOption<Value>[];
  readonly value: Value | null;
  readonly onChange: (value: Value) => void;
  /** Nombre del campo: lo lee el lector de pantalla y titula la hoja. */
  readonly accessibilityLabel: string;
  readonly placeholder?: string;
}

const FIELD_HEIGHT = 52;
const TILE = 28;
const SHEET_TILE = 44;
const GRID_COLUMNS = 4;
const MENU_MIN_WIDTH = 260;
const MENU_MAX_HEIGHT_RATIO = 0.6;
const SHEET_MAX_HEIGHT_RATIO = 0.75;
const MENU_GAP = 8;
const GRABBER = { width: 36, height: 5 };
/** Opacidad (hex) del fondo tenue del ícono en la hoja Premium. */
const TINT_ALPHA = '26';
const ICON_ON_COLOR = '#FFFFFF';
const PRESSED_OPACITY = 0.7;
const PERCENT = 100;

interface Anchor {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    field: {
      minHeight: Math.max(FIELD_HEIGHT, minTouchTarget),
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.materials.radius.control,
      borderWidth: 1,
      borderColor: theme.materials.stroke,
      backgroundColor: theme.materials.fill,
      ...glassEffect(theme.materials),
    },
    fieldText: { flex: 1, minWidth: 0 },
    scrim: { ...StyleSheet.absoluteFill, backgroundColor: theme.materials.scrim },
    menu: {
      position: 'absolute',
      minWidth: MENU_MIN_WIDTH,
      borderRadius: theme.materials.radius.card,
      borderWidth: 1,
      borderColor: theme.materials.stroke,
      backgroundColor: theme.materials.popover,
      paddingVertical: theme.spacing.xs,
      overflow: 'hidden',
      boxShadow: '0 24px 60px rgba(0,0,0,0.45)',
      ...glassEffect(theme.materials),
    },
    menuItem: {
      minHeight: minTouchTarget,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      paddingHorizontal: theme.spacing.md,
    },
    check: { width: 18, alignItems: 'center' },
    sheet: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      borderTopLeftRadius: theme.radii.xxl,
      borderTopRightRadius: theme.radii.xxl,
      borderWidth: 1,
      borderColor: theme.materials.stroke,
      backgroundColor: theme.materials.popover,
      paddingHorizontal: theme.spacing.md,
      paddingTop: theme.spacing.xs,
      paddingBottom: theme.spacing.xl,
      gap: theme.spacing.sm,
      ...glassEffect(theme.materials),
    },
    grabber: {
      alignSelf: 'center',
      width: GRABBER.width,
      height: GRABBER.height,
      borderRadius: GRABBER.height,
      backgroundColor: theme.materials.stroke,
    },
    grid: { flexDirection: 'row', flexWrap: 'wrap' },
    cell: {
      width: `${PERCENT / GRID_COLUMNS}%`,
      alignItems: 'center',
      gap: theme.spacing.xxs,
      paddingVertical: theme.spacing.sm,
      borderRadius: theme.radii.lg,
      borderWidth: 1,
      borderColor: 'transparent',
    },
    cellSelected: { borderColor: theme.colors.accent, backgroundColor: theme.materials.fillRaised },
    sheetRow: {
      minHeight: Math.max(FIELD_HEIGHT, minTouchTarget),
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.materials.stroke,
    },
  });

/** Cuadro de color con el ícono de la opción: sólido en Cristal, tenue en Premium. */
function OptionTile({
  icon,
  color,
  size,
  tinted,
}: {
  readonly icon: IconName;
  readonly color: string;
  readonly size: number;
  readonly tinted: boolean;
}) {
  const iconSize = Math.round(size * 0.55);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.3,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: tinted ? `${color}${TINT_ALPHA}` : color,
      }}
    >
      <Icon name={icon} size={iconSize} color={tinted ? color : ICON_ON_COLOR} />
    </View>
  );
}

/**
 * Campo para elegir una opción de una lista larga (categoría, cuenta, proyecto…).
 * En Cristal abre un menú junto al campo; en Premium, una hoja desde abajo
 * (con cuadrícula de íconos si las opciones los traen).
 */
export function Select<Value extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
  placeholder = 'Elegir',
}: SelectProps<Value>) {
  const styles = useThemedStyles(createStyles);
  const { materials } = useTheme();
  const window = useWindowDimensions();
  const fieldRef = useRef<ComponentRef<typeof View>>(null);
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const current = options.find((option) => option.value === value) ?? null;
  const asMenu = materials.picker === 'menu';
  const tinted = !asMenu;
  const withIcons = options.some((option) => option.icon);

  const show = () => {
    fieldRef.current?.measureInWindow((x, y, width, height) => setAnchor({ x, y, width, height }));
    setOpen(true);
  };
  const choose = (next: Value) => {
    onChange(next);
    setOpen(false);
  };

  const menuHeight = window.height * MENU_MAX_HEIGHT_RATIO;
  const opensUp = anchor ? anchor.y + anchor.height + menuHeight > window.height : false;
  const menuPosition = anchor
    ? {
        left: Math.min(anchor.x, window.width - Math.max(anchor.width, MENU_MIN_WIDTH) - MENU_GAP),
        width: Math.max(anchor.width, MENU_MIN_WIDTH),
        ...(opensUp
          ? { bottom: window.height - anchor.y + MENU_GAP }
          : { top: anchor.y + anchor.height + MENU_GAP }),
      }
    : { left: MENU_GAP * 2, right: MENU_GAP * 2, top: window.height / 4 };

  const optionRadio = (option: SelectOption<Value>) => ({
    accessibilityRole: 'radio' as const,
    accessibilityLabel: option.label,
    accessibilityState: { selected: option.value === value },
    onPress: () => choose(option.value),
  });

  return (
    <>
      <Pressable
        ref={fieldRef}
        accessibilityRole="button"
        accessibilityLabel={`${accessibilityLabel}: ${current?.label ?? placeholder}`}
        accessibilityState={{ expanded: open }}
        onPress={show}
        style={({ pressed }) => [styles.field, pressed && { opacity: PRESSED_OPACITY }]}
      >
        {current?.icon && current.color ? (
          <OptionTile icon={current.icon} color={current.color} size={TILE} tinted={tinted} />
        ) : null}
        <View style={styles.fieldText}>
          <Text
            variant="bodyStrong"
            tone={current ? 'textPrimary' : 'textSecondary'}
            numberOfLines={1}
          >
            {current?.label ?? placeholder}
          </Text>
        </View>
        <Icon name={asMenu ? 'chevronUpDown' : 'chevronDown'} size={18} tone="textSecondary" />
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType={asMenu ? 'fade' : 'slide'}
        onRequestClose={() => setOpen(false)}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cerrar"
          style={styles.scrim}
          onPress={() => setOpen(false)}
        />
        {asMenu ? (
          <View
            style={[styles.menu, menuPosition, { maxHeight: menuHeight }]}
            accessibilityRole="radiogroup"
            accessibilityLabel={accessibilityLabel}
          >
            <ScrollView>
              {options.map((option) => (
                <Pressable
                  key={option.value}
                  {...optionRadio(option)}
                  style={({ pressed }) => [
                    styles.menuItem,
                    pressed && { opacity: PRESSED_OPACITY },
                  ]}
                >
                  <View style={styles.check}>
                    {option.value === value ? <Icon name="check" size={16} /> : null}
                  </View>
                  <View style={styles.fieldText}>
                    <Text numberOfLines={1}>{option.label}</Text>
                  </View>
                  {option.icon && option.color ? (
                    <OptionTile
                      icon={option.icon}
                      color={option.color}
                      size={TILE}
                      tinted={false}
                    />
                  ) : null}
                </Pressable>
              ))}
            </ScrollView>
          </View>
        ) : (
          <View
            style={[styles.sheet, { maxHeight: window.height * SHEET_MAX_HEIGHT_RATIO }]}
            accessibilityRole="radiogroup"
            accessibilityLabel={accessibilityLabel}
          >
            <View style={styles.grabber} />
            <Stack direction="row" justify="space-between" align="center">
              <Text variant="heading">{accessibilityLabel}</Text>
            </Stack>
            <ScrollView>
              {withIcons ? (
                <View style={styles.grid}>
                  {options.map((option) => (
                    <Pressable
                      key={option.value}
                      {...optionRadio(option)}
                      style={[styles.cell, option.value === value && styles.cellSelected]}
                    >
                      {option.icon && option.color ? (
                        <OptionTile
                          icon={option.icon}
                          color={option.color}
                          size={SHEET_TILE}
                          tinted
                        />
                      ) : null}
                      <Text variant="caption" align="center" numberOfLines={2}>
                        {option.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              ) : (
                options.map((option) => (
                  <Pressable key={option.value} {...optionRadio(option)} style={styles.sheetRow}>
                    <View style={styles.fieldText}>
                      <Text>{option.label}</Text>
                    </View>
                    {option.value === value ? <Icon name="check" size={18} /> : null}
                  </Pressable>
                ))
              )}
            </ScrollView>
          </View>
        )}
      </Modal>
    </>
  );
}

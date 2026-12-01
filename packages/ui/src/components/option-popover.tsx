import { type ComponentRef, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Icon } from '../primitives/icon';
import type { IconName } from '../primitives/icon-paths';
import { glassEffect } from '../primitives/material-effects';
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

/** Rectángulo del campo que abrió el menú, en coordenadas de la ventana. */
export interface PopoverAnchor {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

const ROW_HEIGHT = 52;
const MENU_TILE = 28;
const SHEET_TILE = 44;
const GRID_COLUMNS = 4;
const MENU_MIN_WIDTH = 260;
const MENU_MAX_HEIGHT_RATIO = 0.6;
const SHEET_MAX_HEIGHT_RATIO = 0.75;
const MENU_GAP = 8;
const CHECK_WIDTH = 18;
const GRABBER = { width: 36, height: 5 };
/** Opacidad (hex) del fondo tenue del ícono en Premium. */
const TINT_ALPHA = '26';
const ICON_ON_COLOR = '#FFFFFF';
const TILE_ICON_RATIO = 0.55;
const TILE_RADIUS_RATIO = 0.3;
const PRESSED_OPACITY = 0.7;
const PERCENT = 100;

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    grow: { flex: 1, minWidth: 0 },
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
    check: { width: CHECK_WIDTH, alignItems: 'center' },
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
      minHeight: Math.max(ROW_HEIGHT, minTouchTarget),
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.materials.stroke,
    },
  });

export interface OptionTileProps {
  readonly icon: IconName;
  readonly color: string;
  readonly size: number;
  /** Fondo tenue con el ícono de color (Premium) en vez de cuadro sólido (Cristal). */
  readonly tinted: boolean;
}

/** Cuadro de color con el ícono de una opción: sólido en Cristal, tenue en Premium. */
export function OptionTile({ icon, color, size, tinted }: OptionTileProps) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size * TILE_RADIUS_RATIO,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: tinted ? `${color}${TINT_ALPHA}` : color,
      }}
    >
      <Icon
        name={icon}
        size={Math.round(size * TILE_ICON_RATIO)}
        color={tinted ? color : ICON_ON_COLOR}
      />
    </View>
  );
}

/**
 * Estado de un campo que abre opciones: si está abierto y dónde está en la ventana
 * (para que el menú de Cristal salga junto a él).
 */
export const useOptionPopover = () => {
  const triggerRef = useRef<ComponentRef<typeof View>>(null);
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState<PopoverAnchor | null>(null);
  const show = () => {
    triggerRef.current?.measureInWindow((x, y, width, height) =>
      setAnchor({ x, y, width, height }),
    );
    setOpen(true);
  };
  const hide = () => setOpen(false);
  return { triggerRef, open, anchor, show, hide };
};

export interface OptionPopoverProps<Value extends string> {
  readonly visible: boolean;
  readonly anchor: PopoverAnchor | null;
  readonly options: readonly SelectOption<Value>[];
  readonly value: Value | null;
  readonly onChoose: (value: Value) => void;
  readonly onClose: () => void;
  /** Nombre del campo: lo lee el lector de pantalla y titula la hoja. */
  readonly title: string;
}

/**
 * Lista de opciones de un campo. En Cristal es un menú junto al campo; en Premium, una hoja
 * desde abajo (con cuadrícula de íconos si las opciones los traen). La comparten `Select` y
 * `SelectRow` para que ambos abran exactamente lo mismo.
 */
export function OptionPopover<Value extends string>({
  visible,
  anchor,
  options,
  value,
  onChoose,
  onClose,
  title,
}: OptionPopoverProps<Value>) {
  const styles = useThemedStyles(createStyles);
  const { materials } = useTheme();
  const window = useWindowDimensions();
  const asMenu = materials.picker === 'menu';
  const withIcons = options.some((option) => option.icon);

  const menuHeight = window.height * MENU_MAX_HEIGHT_RATIO;
  const menuWidth = Math.max(anchor?.width ?? 0, MENU_MIN_WIDTH);
  const opensUp = anchor ? anchor.y + anchor.height + menuHeight > window.height : false;
  const menuPosition = anchor
    ? {
        left: Math.min(anchor.x, window.width - menuWidth - MENU_GAP),
        width: menuWidth,
        ...(opensUp
          ? { bottom: window.height - anchor.y + MENU_GAP }
          : { top: anchor.y + anchor.height + MENU_GAP }),
      }
    : { left: MENU_GAP * 2, right: MENU_GAP * 2, top: window.height / 4 };

  const optionRadio = (option: SelectOption<Value>) => ({
    accessibilityRole: 'radio' as const,
    accessibilityLabel: option.label,
    accessibilityState: { selected: option.value === value },
    onPress: () => onChoose(option.value),
  });

  const menu = (
    <View
      style={[styles.menu, menuPosition, { maxHeight: menuHeight }]}
      accessibilityRole="radiogroup"
      accessibilityLabel={title}
    >
      <ScrollView>
        {options.map((option) => (
          <Pressable
            key={option.value}
            {...optionRadio(option)}
            style={({ pressed }) => [styles.menuItem, pressed && { opacity: PRESSED_OPACITY }]}
          >
            <View style={styles.check}>
              {option.value === value ? <Icon name="check" size={16} /> : null}
            </View>
            <View style={styles.grow}>
              <Text numberOfLines={1}>{option.label}</Text>
            </View>
            {option.icon && option.color ? (
              <OptionTile icon={option.icon} color={option.color} size={MENU_TILE} tinted={false} />
            ) : null}
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );

  const sheet = (
    <View
      style={[styles.sheet, { maxHeight: window.height * SHEET_MAX_HEIGHT_RATIO }]}
      accessibilityRole="radiogroup"
      accessibilityLabel={title}
    >
      <View style={styles.grabber} />
      <Text variant="heading">{title}</Text>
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
                  <OptionTile icon={option.icon} color={option.color} size={SHEET_TILE} tinted />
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
              <View style={styles.grow}>
                <Text>{option.label}</Text>
              </View>
              {option.value === value ? <Icon name="check" size={18} /> : null}
            </Pressable>
          ))
        )}
      </ScrollView>
    </View>
  );

  return (
    <Modal
      visible={visible}
      transparent
      animationType={asMenu ? 'fade' : 'slide'}
      onRequestClose={onClose}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Cerrar"
        style={styles.scrim}
        onPress={onClose}
      />
      {asMenu ? menu : sheet}
    </Modal>
  );
}

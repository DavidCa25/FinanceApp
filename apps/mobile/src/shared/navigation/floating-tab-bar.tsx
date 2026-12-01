import {
  glassEffect,
  Icon,
  type IconName,
  Stack,
  type Theme,
  useTheme,
  useThemedStyles,
} from '@nido/ui';
import { Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export interface TabItem {
  readonly routeName: string;
  readonly label: string;
  readonly icon: IconName;
}

export interface FloatingTabBarProps {
  readonly tabs: readonly TabItem[];
  readonly activeRouteName: string;
  readonly onSelect: (routeName: string) => void;
  readonly onPrimaryAction: () => void;
  readonly primaryActionLabel: string;
}

const BAR_HEIGHT = 68;
const PRIMARY_SIZE = 52;
const TAB_SIZE = 48;
const PRIMARY_INDEX = 2;

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    bar: {
      position: 'absolute',
      left: theme.spacing.md,
      right: theme.spacing.md,
      height: BAR_HEIGHT,
      borderRadius: Math.min(theme.materials.radius.button, BAR_HEIGHT / 2),
      backgroundColor: theme.materials.bar.fill,
      borderWidth: 1,
      borderColor: theme.materials.stroke,
      ...glassEffect(theme.materials),
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-around',
    },
    tab: { width: TAB_SIZE, height: TAB_SIZE, alignItems: 'center', justifyContent: 'center' },
    primary: {
      width: PRIMARY_SIZE,
      height: PRIMARY_SIZE,
      borderRadius: Math.min(theme.materials.radius.button, PRIMARY_SIZE / 2),
      backgroundColor: theme.materials.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });

/** Barra inferior flotante con el botón principal (+ Registrar) al centro. */
export function FloatingTabBar({
  tabs,
  activeRouteName,
  onSelect,
  onPrimaryAction,
  primaryActionLabel,
}: FloatingTabBarProps) {
  const styles = useThemedStyles(createStyles);
  const { materials } = useTheme();
  const insets = useSafeAreaInsets();
  const items = tabs.map((tab) => {
    const active = tab.routeName === activeRouteName;
    return (
      <Pressable
        key={tab.routeName}
        accessibilityRole="tab"
        accessibilityLabel={tab.label}
        accessibilityState={{ selected: active }}
        onPress={() => onSelect(tab.routeName)}
        style={styles.tab}
      >
        <Icon name={tab.icon} tone={active ? materials.bar.iconActive : materials.bar.icon} />
      </Pressable>
    );
  });
  items.splice(
    PRIMARY_INDEX,
    0,
    <Pressable
      key="primary"
      accessibilityRole="button"
      accessibilityLabel={primaryActionLabel}
      onPress={onPrimaryAction}
      style={styles.primary}
    >
      <Icon name="plus" tone="onAccent" />
    </Pressable>,
  );
  return (
    <Stack
      accessibilityRole="tablist"
      style={[styles.bar, { bottom: Math.max(insets.bottom, 12) }]}
    >
      {items}
    </Stack>
  );
}

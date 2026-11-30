import { Icon, type IconName, Stack, type Theme, useThemedStyles } from '@nido/ui';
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
      borderRadius: theme.radii.xl,
      backgroundColor: theme.colors.emphasis,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-around',
    },
    tab: { width: TAB_SIZE, height: TAB_SIZE, alignItems: 'center', justifyContent: 'center' },
    primary: {
      width: PRIMARY_SIZE,
      height: PRIMARY_SIZE,
      borderRadius: theme.radii.lg,
      backgroundColor: theme.colors.accent,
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
        <Icon name={tab.icon} tone={active ? 'accent' : 'onEmphasis'} />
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

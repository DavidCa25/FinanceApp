import type { ThemePreference } from '@nido/ui';
import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = 'nido.theme-preference';
const VALID_PREFERENCES: readonly ThemePreference[] = ['system', 'light', 'dark'];

const isThemePreference = (value: string | null): value is ThemePreference =>
  value !== null && (VALID_PREFERENCES as readonly string[]).includes(value);

export const themePreferenceStorage = {
  async load(): Promise<ThemePreference> {
    const stored = await AsyncStorage.getItem(STORAGE_KEY).catch(() => null);
    return isThemePreference(stored) ? stored : 'system';
  },
  async save(preference: ThemePreference): Promise<void> {
    await AsyncStorage.setItem(STORAGE_KEY, preference).catch(() => undefined);
  },
};

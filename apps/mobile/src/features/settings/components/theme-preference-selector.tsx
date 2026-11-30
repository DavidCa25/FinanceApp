import { SegmentedControl, type ThemePreference, useThemePreference } from '@nido/ui';
import { strings } from '../strings';

const options = [
  { value: 'system', label: strings.theme.system, icon: 'device' },
  { value: 'light', label: strings.theme.light, icon: 'sun' },
  { value: 'dark', label: strings.theme.dark, icon: 'moon' },
] as const satisfies ReadonlyArray<{ value: ThemePreference; label: string; icon: string }>;

export function ThemePreferenceSelector() {
  const { preference, setPreference } = useThemePreference();
  return (
    <SegmentedControl
      accessibilityLabel={strings.theme.label}
      options={options}
      value={preference}
      onChange={setPreference}
    />
  );
}

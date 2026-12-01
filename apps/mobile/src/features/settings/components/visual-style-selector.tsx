import { SegmentedControl, Stack, Text, useVisualStyle, type VisualStyle } from '@nido/ui';
import { strings } from '../strings';

const options = [
  { value: 'premium', label: strings.visualStyle.premium },
  { value: 'glass', label: strings.visualStyle.glass },
] as const satisfies ReadonlyArray<{ value: VisualStyle; label: string }>;

/** Elegir entre el estilo Premium y el estilo Cristal; se aplica al instante en toda la app. */
export function VisualStyleSelector() {
  const { visualStyle, setVisualStyle } = useVisualStyle();
  return (
    <Stack gap="xs">
      <SegmentedControl
        accessibilityLabel={strings.visualStyle.label}
        options={options}
        value={visualStyle}
        onChange={setVisualStyle}
      />
      <Text variant="caption" tone="textSecondary">
        {strings.visualStyle.hint}
      </Text>
    </Stack>
  );
}

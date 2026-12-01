import { Button, Section, Stack, Surface, Text, TextField } from '@nido/ui';
import { useState } from 'react';
import { errorMessage } from '@/shared/data/result-query';
import { useDeleteAccount, useExportCsv } from '../hooks/use-closing';
import { strings } from '../strings';

/** Exportar sus movimientos y borrar la cuenta (Ajustes). */
export function YourDataSection() {
  const exportCsv = useExportCsv();
  const remove = useDeleteAccount();
  const [confirmation, setConfirmation] = useState('');
  return (
    <Section title={strings.data.title}>
      <Stack gap="sm">
        <Button
          label={strings.data.export}
          variant="secondary"
          onPress={() => exportCsv.mutate()}
          loading={exportCsv.isPending}
          fullWidth
        />
        {exportCsv.data ? <Text tone="success">{strings.data.exported}</Text> : null}
        <Surface padding="md">
          <Stack gap="sm">
            <Text variant="bodyStrong">{strings.data.deleteTitle}</Text>
            <Text tone="textSecondary">{strings.data.deleteBody}</Text>
            <TextField
              label={strings.data.deleteLabel}
              value={confirmation}
              onChangeText={setConfirmation}
              autoCapitalize="characters"
            />
            {remove.error ? (
              <Text tone="danger" accessibilityRole="alert">
                {errorMessage(remove.error)}
              </Text>
            ) : null}
            <Button
              label={strings.data.delete}
              variant="secondary"
              onPress={() => remove.mutate(confirmation)}
              disabled={confirmation.trim().toUpperCase() !== 'BORRAR'}
              loading={remove.isPending}
              fullWidth
            />
          </Stack>
        </Surface>
      </Stack>
    </Section>
  );
}

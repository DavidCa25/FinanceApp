import { ConfirmButton, Stack, Surface, Text, TextField } from '@nido/ui';
import { useState } from 'react';
import { errorMessage } from '@/shared/data/result-query';
import { useMoveToPartnerHousehold } from '../hooks/use-household';
import { strings } from '../strings';

/**
 * Para quien creó su propio hogar y está sola o solo en él: se une al hogar de su pareja
 * llevando sus datos, después de confirmar.
 */
export function MoveToPartnerHousehold() {
  const move = useMoveToPartnerHousehold();
  const [code, setCode] = useState('');

  return (
    <Surface padding="lg">
      <Stack gap="sm">
        <Text variant="heading">{strings.move.title}</Text>
        <Text tone="textSecondary">{strings.move.body}</Text>
        <TextField
          label={strings.move.codeLabel}
          placeholder={strings.move.codePlaceholder}
          value={code}
          onChangeText={setCode}
          autoCapitalize="characters"
          autoCorrect={false}
          error={move.error ? errorMessage(move.error) : null}
        />
        {code.trim() ? (
          <ConfirmButton
            label={strings.move.action}
            question={strings.move.question}
            confirmLabel={strings.move.confirm}
            onConfirm={() => move.mutate(code)}
            loading={move.isPending}
            variant="secondary"
            fullWidth
          />
        ) : null}
      </Stack>
    </Surface>
  );
}

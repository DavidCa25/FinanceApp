import { Button, Logo, Screen, Stack, Surface, Text, TextField } from '@nido/ui';
import { useState } from 'react';
import { errorMessage } from '@/shared/data/result-query';
import { useHouseholdSetup } from '../hooks/use-household';
import { strings } from '../strings';

/** Primer paso después del login: crear el hogar o unirse con el código de la pareja. */
export function HouseholdSetupScreen() {
  const { create, join } = useHouseholdSetup();
  const [name, setName] = useState('');
  const [code, setCode] = useState('');

  return (
    <Screen>
      <Stack gap="xs">
        <Logo size={40} withWordmark />
        <Text variant="title" accessibilityRole="header">
          {strings.setup.title}
        </Text>
        <Text tone="textSecondary">{strings.setup.subtitle}</Text>
      </Stack>

      <Surface padding="lg">
        <Stack gap="sm">
          <Text variant="heading">{strings.setup.createTitle}</Text>
          <TextField
            label={strings.setup.nameLabel}
            placeholder={strings.setup.namePlaceholder}
            value={name}
            onChangeText={setName}
            error={create.error ? errorMessage(create.error) : null}
          />
          <Button
            label={strings.setup.create}
            onPress={() => create.mutate(name)}
            loading={create.isPending}
            disabled={name.trim().length === 0}
            fullWidth
          />
        </Stack>
      </Surface>

      <Surface padding="lg">
        <Stack gap="sm">
          <Text variant="heading">{strings.setup.joinTitle}</Text>
          <TextField
            label={strings.setup.codeLabel}
            placeholder={strings.setup.codePlaceholder}
            value={code}
            onChangeText={setCode}
            autoCapitalize="characters"
            autoCorrect={false}
            error={join.error ? errorMessage(join.error) : null}
          />
          <Button
            label={strings.setup.join}
            variant="inverse"
            onPress={() => join.mutate(code)}
            loading={join.isPending}
            disabled={code.trim().length === 0}
            fullWidth
          />
        </Stack>
      </Surface>
    </Screen>
  );
}

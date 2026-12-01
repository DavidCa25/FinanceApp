import type { BudgetConcept } from '@nido/domain';
import {
  Button,
  Chip,
  ChipGroup,
  ListRow,
  Screen,
  ScreenHeader,
  Section,
  Stack,
  Surface,
  Text,
  TextField,
} from '@nido/ui';
import { useState } from 'react';
import { useCategories } from '@/features/transactions';
import { QueryState } from '@/shared/components/query-state';
import { errorMessage } from '@/shared/data/result-query';
import { useCategoryActions } from '../hooks/use-closing';
import { conceptOptions, strings } from '../strings';

const conceptLabel = (concept: BudgetConcept) =>
  conceptOptions.find((option) => option.value === concept)?.label ?? concept;

/** Catálogo general y categorías propias del hogar. */
export function CategoriesScreen({ onBack }: { readonly onBack: () => void }) {
  const categories = useCategories();
  const { create, remove } = useCategoryActions();
  const [name, setName] = useState('');
  const [concept, setConcept] = useState<BudgetConcept>('variable');
  const [smallSpend, setSmallSpend] = useState(false);
  const custom = (categories.data ?? []).filter((category) => category.custom);
  const builtIn = (categories.data ?? []).filter((category) => !category.custom);
  return (
    <Screen>
      <ScreenHeader title={strings.categories.title} onBack={onBack} />
      <Text tone="textSecondary">{strings.categories.intro}</Text>
      <Surface padding="md">
        <Stack gap="sm">
          <TextField
            label={strings.categories.name}
            placeholder={strings.categories.namePlaceholder}
            value={name}
            onChangeText={setName}
          />
          <Text variant="label" tone="textSecondary">
            {strings.categories.concept}
          </Text>
          <ChipGroup
            accessibilityLabel={strings.categories.concept}
            options={conceptOptions}
            value={concept}
            onChange={setConcept}
          />
          <Chip
            label={strings.categories.smallSpend}
            selected={smallSpend}
            onPress={() => setSmallSpend((value) => !value)}
          />
          {create.error ? (
            <Text tone="danger" accessibilityRole="alert">
              {errorMessage(create.error)}
            </Text>
          ) : null}
          <Button
            label={strings.categories.create}
            disabled={!name.trim()}
            loading={create.isPending}
            onPress={() =>
              create.mutate(
                { name, concept, isSmallSpend: smallSpend },
                { onSuccess: () => setName('') },
              )
            }
            fullWidth
          />
        </Stack>
      </Surface>
      <QueryState query={categories}>
        <Section title={strings.categories.custom} card>
          {custom.length === 0 ? (
            <Text tone="textSecondary">{strings.categories.empty}</Text>
          ) : (
            custom.map((category) => (
              <ListRow
                key={category.id}
                title={category.name}
                subtitle={conceptLabel(category.concept)}
                trailing={
                  <Button
                    label={strings.categories.remove}
                    variant="ghost"
                    onPress={() => remove.mutate(category)}
                  />
                }
              />
            ))
          )}
        </Section>
        <Section title={strings.categories.builtIn} card>
          {builtIn.map((category) => (
            <ListRow
              key={category.id}
              title={category.name}
              subtitle={conceptLabel(category.concept)}
            />
          ))}
        </Section>
      </QueryState>
    </Screen>
  );
}

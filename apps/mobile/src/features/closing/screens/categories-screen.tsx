import type { Category } from '@nido/application';
import type { BudgetConcept } from '@nido/domain';
import {
  Button,
  Chip,
  ChipGroup,
  ConfirmButton,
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

/** Alta de una categoría propia, o corrección de una existente si recibe `category`. */
function CategoryForm({
  category,
  onDone,
}: {
  readonly category?: Category;
  readonly onDone?: () => void;
}) {
  const { create } = useCategoryActions();
  const [name, setName] = useState(category?.name ?? '');
  const [concept, setConcept] = useState<BudgetConcept>(category?.concept ?? 'variable');
  const [smallSpend, setSmallSpend] = useState(category?.isSmallSpend ?? false);
  return (
    <Surface padding="md">
      <Stack gap="sm">
        {category ? (
          <Text variant="bodyStrong">{strings.categories.editTitle(category.name)}</Text>
        ) : null}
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
          label={category ? strings.categories.saveChanges : strings.categories.create}
          disabled={!name.trim()}
          loading={create.isPending}
          onPress={() =>
            create.mutate(
              {
                input: { name, concept, isSmallSpend: smallSpend },
                ...(category ? { id: category.id } : {}),
              },
              { onSuccess: () => (onDone ? onDone() : setName('')) },
            )
          }
          fullWidth
        />
        {onDone ? (
          <Button label={strings.categories.cancel} variant="ghost" onPress={onDone} />
        ) : null}
      </Stack>
    </Surface>
  );
}

/** Catálogo general y categorías propias del hogar. */
export function CategoriesScreen({ onBack }: { readonly onBack: () => void }) {
  const categories = useCategories();
  const { remove } = useCategoryActions();
  const [editingId, setEditingId] = useState<string | null>(null);
  const custom = (categories.data ?? []).filter((category) => category.custom);
  const builtIn = (categories.data ?? []).filter((category) => !category.custom);
  const editing = custom.find((category) => category.id === editingId);
  return (
    <Screen>
      <ScreenHeader title={strings.categories.title} onBack={onBack} />
      <Text tone="textSecondary">{strings.categories.intro}</Text>
      {editing ? (
        <CategoryForm key={editing.id} category={editing} onDone={() => setEditingId(null)} />
      ) : (
        <CategoryForm />
      )}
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
                  <Stack gap="xxs" align="flex-end">
                    <Button
                      label={strings.categories.edit}
                      variant="ghost"
                      onPress={() => setEditingId(category.id)}
                    />
                    <ConfirmButton
                      label={strings.categories.remove}
                      question={strings.categories.removeQuestion}
                      confirmLabel={strings.categories.removeConfirm}
                      onConfirm={() => remove.mutate(category)}
                      loading={remove.isPending}
                    />
                  </Stack>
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

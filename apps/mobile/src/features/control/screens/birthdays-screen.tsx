import type { Person } from '@nido/application';
import { CalendarDate, Money } from '@nido/domain';
import {
  Button,
  Chip,
  ConfirmButton,
  DateField,
  EmptyState,
  formatCurrency,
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
import { QueryState } from '@/shared/components/query-state';
import { errorMessage } from '@/shared/data/result-query';
import { formatIsoDate } from '@/shared/format/dates';
import { useBirthdays, usePersonActions } from '../hooks/use-control';
import { strings } from '../strings';

/** Año bisiesto que rellena la fecha cuando no se sabe el año (acepta el 29 de febrero). */
const PLACEHOLDER_YEAR = 2000;
const pad = (value: number) => String(value).padStart(2, '0');
const birthdayText = (person: Person): string =>
  `${person.birthYear ?? PLACEHOLDER_YEAR}-${pad(person.birthMonth)}-${pad(person.birthDay)}`;

/** Alta de un cumpleaños, o corrección de uno existente si recibe `person`. */
function PersonForm({
  person,
  onDone,
}: {
  readonly person?: Person;
  readonly onDone?: () => void;
}) {
  const { save } = usePersonActions();
  const [name, setName] = useState(person?.name ?? '');
  const [date, setDate] = useState(person ? birthdayText(person) : '');
  const [knowsYear, setKnowsYear] = useState(person ? person.birthYear !== null : true);
  const [relation, setRelation] = useState(person?.relation ?? '');
  const [budget, setBudget] = useState(
    person?.giftBudget ? String(person.giftBudget.toPesos()) : '',
  );
  const [isPrivate, setIsPrivate] = useState(person?.visibility === 'private');

  const submit = () => {
    const birthday = CalendarDate.parse(date);
    const gift = Money.fromPesos(Number(budget));
    save.mutate(
      {
        input: {
          name,
          relation: relation.trim() || null,
          birthMonth: birthday.month,
          birthDay: birthday.day,
          birthYear: knowsYear ? birthday.year : null,
          giftBudget: budget && gift.ok && gift.value.cents > 0 ? gift.value : null,
          visibility: isPrivate ? 'private' : 'shared',
        },
        ...(person ? { id: person.id } : {}),
      },
      {
        onSuccess: () => {
          if (onDone) return onDone();
          setName('');
          setDate('');
          setRelation('');
          setBudget('');
        },
      },
    );
  };

  return (
    <Section title={person ? strings.birthdays.editTitle(person.name) : strings.birthdays.addTitle}>
      <Surface padding="md">
        <Stack gap="sm">
          <TextField
            label={strings.birthdays.name}
            placeholder={strings.birthdays.namePlaceholder}
            value={name}
            onChangeText={setName}
          />
          <DateField label={strings.birthdays.date} value={date} onChange={setDate} />
          <Stack direction="row" gap="xs" wrap>
            <Chip
              label={strings.birthdays.knowsYear}
              selected={knowsYear}
              onPress={() => setKnowsYear((value) => !value)}
            />
            <Chip
              label={strings.birthdays.private}
              selected={isPrivate}
              onPress={() => setIsPrivate((value) => !value)}
            />
          </Stack>
          <TextField
            label={strings.birthdays.relation}
            value={relation}
            onChangeText={setRelation}
          />
          <TextField
            label={strings.birthdays.budget}
            value={budget}
            onChangeText={setBudget}
            inputMode="decimal"
          />
          {save.error ? (
            <Text tone="danger" accessibilityRole="alert">
              {errorMessage(save.error)}
            </Text>
          ) : null}
          <Button
            label={person ? strings.birthdays.saveChanges : strings.birthdays.save}
            onPress={submit}
            disabled={!name.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(date)}
            loading={save.isPending}
            fullWidth
          />
          {onDone ? (
            <Button label={strings.birthdays.cancel} variant="ghost" onPress={onDone} />
          ) : null}
        </Stack>
      </Surface>
    </Section>
  );
}

/** Cumpleaños de la familia y amigos, con presupuesto de regalo; salen en el calendario de iCloud. */
export function BirthdaysScreen({ onBack }: { readonly onBack: () => void }) {
  const birthdays = useBirthdays();
  const { remove } = usePersonActions();
  const items = birthdays.data ?? [];
  const [editingId, setEditingId] = useState<string | null>(null);
  const editing = items.find((item) => item.person.id === editingId)?.person;
  return (
    <Screen>
      <ScreenHeader title={strings.birthdays.title} onBack={onBack} />
      <QueryState query={birthdays}>
        {items.length === 0 ? (
          <EmptyState
            icon="gift"
            title={strings.birthdays.emptyTitle}
            body={strings.birthdays.emptyBody}
          />
        ) : (
          <Section title={strings.birthdays.title} card>
            {items.map((item) => (
              <ListRow
                key={item.person.id}
                title={item.person.name}
                subtitle={[
                  `${strings.birthdays.inDays(item.daysUntil)} · ${formatIsoDate(item.date.toISO())}`,
                  item.turning ? strings.birthdays.turning(item.turning) : null,
                  item.person.giftBudget
                    ? strings.birthdays.gift(formatCurrency(item.person.giftBudget.cents))
                    : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
                trailing={
                  <Stack gap="xxs" align="flex-end">
                    <Button
                      label={strings.birthdays.edit}
                      variant="ghost"
                      onPress={() => setEditingId(item.person.id)}
                    />
                    <ConfirmButton
                      label={strings.birthdays.remove}
                      question={strings.birthdays.removeQuestion}
                      confirmLabel={strings.birthdays.removeConfirm}
                      onConfirm={() => remove.mutate(item.person.id)}
                      loading={remove.isPending}
                    />
                  </Stack>
                }
              />
            ))}
          </Section>
        )}
      </QueryState>
      {editing ? (
        <PersonForm key={editing.id} person={editing} onDone={() => setEditingId(null)} />
      ) : (
        <PersonForm />
      )}
    </Screen>
  );
}

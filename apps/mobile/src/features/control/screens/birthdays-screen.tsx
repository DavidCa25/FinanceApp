import { CalendarDate, Money } from '@nido/domain';
import {
  Button,
  Chip,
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

function AddPerson() {
  const { save } = usePersonActions();
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [knowsYear, setKnowsYear] = useState(true);
  const [relation, setRelation] = useState('');
  const [budget, setBudget] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);

  const submit = () => {
    const birthday = CalendarDate.parse(date);
    const gift = Money.fromPesos(Number(budget));
    save.mutate(
      {
        name,
        relation: relation.trim() || null,
        birthMonth: birthday.month,
        birthDay: birthday.day,
        birthYear: knowsYear ? birthday.year : null,
        giftBudget: budget && gift.ok && gift.value.cents > 0 ? gift.value : null,
        visibility: isPrivate ? 'private' : 'shared',
      },
      {
        onSuccess: () => {
          setName('');
          setDate('');
          setRelation('');
          setBudget('');
        },
      },
    );
  };

  return (
    <Section title={strings.birthdays.addTitle}>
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
            label={strings.birthdays.save}
            onPress={submit}
            disabled={!name.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(date)}
            loading={save.isPending}
            fullWidth
          />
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
                  <Button
                    label={strings.birthdays.remove}
                    variant="ghost"
                    onPress={() => remove.mutate(item.person.id)}
                  />
                }
              />
            ))}
          </Section>
        )}
      </QueryState>
      <AddPerson />
    </Screen>
  );
}

import type { MoneyDate } from '@nido/application';
import {
  Button,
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
import { TipCard, useTodayTip } from '@/features/advisor';
import { QueryState } from '@/shared/components/query-state';
import { errorMessage } from '@/shared/data/result-query';
import { formatIsoDate } from '@/shared/format/dates';
import { useMoneyDates, useReports, useSaveMoneyDate } from '../hooks/use-wealth';
import { strings } from '../strings';

/** Cita de dinero mensual: el mes en números, preguntas guía y acuerdos. */
export function MoneyDateScreen({ onBack }: { readonly onBack: () => void }) {
  const reports = useReports();
  const dates = useMoneyDates();
  const save = useSaveMoneyDate();
  const tip = useTodayTip();
  const [agreements, setAgreements] = useState('');
  const [editing, setEditing] = useState<MoneyDate | null>(null);
  const startEditing = (date: MoneyDate) => {
    setEditing(date);
    setAgreements(date.agreements);
  };
  const stopEditing = () => {
    setEditing(null);
    setAgreements('');
  };
  const month = reports.data?.at(-1);
  return (
    <Screen>
      <ScreenHeader title={strings.moneyDate.title} onBack={onBack} />
      <Text tone="textSecondary">{strings.moneyDate.intro}</Text>
      <QueryState query={reports}>
        <Section title={strings.moneyDate.month} card>
          <ListRow
            title={strings.moneyDate.income}
            subtitle={formatCurrency(month?.income.cents ?? 0)}
          />
          <ListRow
            title={strings.moneyDate.spent}
            subtitle={formatCurrency(month?.expenses.cents ?? 0)}
          />
          {(month?.byCategory ?? []).slice(0, 3).map((line) => (
            <ListRow
              key={line.category?.id ?? 'none'}
              title={line.category?.name ?? '—'}
              subtitle={formatCurrency(line.amount.cents)}
            />
          ))}
        </Section>
      </QueryState>
      {tip.data ? <TipCard tip={tip.data} compact /> : null}
      <Section title={strings.moneyDate.questions}>
        <Surface padding="md">
          <Stack gap="xs">
            {strings.moneyDate.questionList.map((question) => (
              <Text key={question}>{`• ${question}`}</Text>
            ))}
          </Stack>
        </Surface>
      </Section>
      <Surface padding="md">
        <Stack gap="sm">
          {editing ? (
            <Text variant="bodyStrong">
              {strings.moneyDate.editing(formatIsoDate(editing.heldOn.toISO()))}
            </Text>
          ) : null}
          <TextField
            label={strings.moneyDate.agreements}
            placeholder={strings.moneyDate.agreementsPlaceholder}
            value={agreements}
            onChangeText={setAgreements}
            multiline
          />
          {save.error ? (
            <Text tone="danger" accessibilityRole="alert">
              {errorMessage(save.error)}
            </Text>
          ) : null}
          <Button
            label={editing ? strings.moneyDate.saveChanges : strings.moneyDate.save}
            disabled={!agreements.trim()}
            loading={save.isPending}
            onPress={() =>
              save.mutate(
                { agreements, ...(editing ? { id: editing.id } : {}) },
                { onSuccess: stopEditing },
              )
            }
            fullWidth
          />
          {editing ? (
            <Button label={strings.moneyDate.cancel} variant="ghost" onPress={stopEditing} />
          ) : null}
        </Stack>
      </Surface>
      {(dates.data ?? []).length > 0 ? (
        <Section title={strings.moneyDate.past} card>
          {(dates.data ?? []).map((date) => (
            <ListRow
              key={date.id}
              title={formatIsoDate(date.heldOn.toISO())}
              subtitle={date.agreements}
              trailing={
                <Button
                  label={strings.moneyDate.edit}
                  variant="ghost"
                  onPress={() => startEditing(date)}
                />
              }
            />
          ))}
        </Section>
      ) : null}
    </Screen>
  );
}

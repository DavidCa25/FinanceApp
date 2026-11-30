import type { Transaction } from '@nido/application';
import { EmptyState, Screen, ScreenHeader, Section, TextField } from '@nido/ui';
import { useState } from 'react';
import { QueryState } from '@/shared/components/query-state';
import { formatDayLabel } from '@/shared/format/dates';
import { TransactionRow } from '../components/transaction-row';
import { useCategories, useMovements } from '../hooks/use-transactions';
import { strings } from '../strings';

const groupByDay = (transactions: readonly Transaction[]) => {
  const groups = new Map<string, Transaction[]>();
  for (const transaction of transactions) {
    const label = formatDayLabel(transaction.occurredAt);
    groups.set(label, [...(groups.get(label) ?? []), transaction]);
  }
  return [...groups.entries()];
};

export function MovementsScreen({
  onBack,
  onOpenTransaction,
}: {
  readonly onBack: () => void;
  readonly onOpenTransaction: (id: string) => void;
}) {
  const [search, setSearch] = useState('');
  const movements = useMovements(search.trim());
  const categories = useCategories();
  const groups = groupByDay(movements.data ?? []);

  return (
    <Screen>
      <ScreenHeader title={strings.movements.title} onBack={onBack} />
      <TextField
        label={strings.movements.search}
        placeholder={strings.movements.searchPlaceholder}
        value={search}
        onChangeText={setSearch}
        autoCorrect={false}
      />
      <QueryState query={movements}>
        {groups.length === 0 ? (
          <EmptyState
            icon="inbox"
            title={strings.movements.emptyTitle}
            body={strings.movements.emptyBody}
          />
        ) : (
          groups.map(([label, transactions]) => (
            <Section key={label} title={label} card>
              {transactions.map((transaction) => (
                <TransactionRow
                  key={transaction.id}
                  transaction={transaction}
                  categories={categories.data ?? []}
                  onPress={() => onOpenTransaction(transaction.id)}
                />
              ))}
            </Section>
          ))
        )}
      </QueryState>
    </Screen>
  );
}

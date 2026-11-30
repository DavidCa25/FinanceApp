import type { Category, Transaction } from '@nido/application';
import { ListRow, MoneyText } from '@nido/ui';
import { formatTime } from '@/shared/format/dates';
import { sourceLabel } from '../strings';

export interface TransactionRowProps {
  readonly transaction: Transaction;
  readonly categories: readonly Category[];
  readonly onPress: () => void;
}

/** Fila de movimiento: comercio, categoría/origen y monto (ingresos con signo +). */
export function TransactionRow({ transaction, categories, onPress }: TransactionRowProps) {
  const category = categories.find((candidate) => candidate.id === transaction.categoryId);
  const cents =
    transaction.kind === 'income' ? transaction.amount.cents : -transaction.amount.cents;
  const subtitle = [
    category?.name,
    sourceLabel[transaction.source],
    formatTime(transaction.occurredAt),
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <ListRow
      title={transaction.merchant || sourceLabel[transaction.source]}
      subtitle={subtitle}
      trailing={
        <MoneyText
          cents={cents}
          signed
          variant="bodyStrong"
          tone={transaction.kind === 'income' ? 'success' : 'textPrimary'}
        />
      }
      onPress={onPress}
    />
  );
}

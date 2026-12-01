import { BarList, Screen, ScreenHeader, Section, Surface } from '@nido/ui';
import { QueryState } from '@/shared/components/query-state';
import { formatIsoDate } from '@/shared/format/dates';
import { useReports } from '../hooks/use-wealth';
import { strings } from '../strings';

const monthLabel = (month: string) => formatIsoDate(`${month}-01`).replace(/^1 /, '');

/** Reportes: gasto de los últimos meses y en qué se fue este mes. */
export function ReportsScreen({ onBack }: { readonly onBack: () => void }) {
  const reports = useReports();
  const months = reports.data ?? [];
  const current = months.at(-1);
  return (
    <Screen>
      <ScreenHeader title={strings.reports.title} onBack={onBack} />
      <QueryState query={reports}>
        <Section title={strings.reports.month}>
          <Surface padding="md">
            <BarList
              items={months.map((month) => ({
                key: month.month,
                label: monthLabel(month.month),
                cents: month.expenses.cents,
              }))}
            />
          </Surface>
        </Section>
        <Section title={strings.reports.categories(current ? monthLabel(current.month) : '')}>
          <Surface padding="md">
            <BarList
              emptyText={strings.reports.empty}
              items={(current?.byCategory ?? []).map((line) => ({
                key: line.category?.id ?? 'none',
                label: line.category?.name ?? strings.reports.uncategorized,
                cents: line.amount.cents,
              }))}
            />
          </Surface>
        </Section>
      </QueryState>
    </Screen>
  );
}

import {
  EmptyState,
  formatCurrency,
  ListRow,
  MoneyText,
  Screen,
  ScreenHeader,
  Section,
  Stack,
  Surface,
  Text,
} from '@nido/ui';
import { QueryState } from '@/shared/components/query-state';
import { formatShortDate } from '@/shared/format/dates';
import { useDeductibles } from '../hooks/use-wealth';
import { deductibleLabel, strings } from '../strings';

/** Deducibles del año, para la declaración anual. */
export function DeductiblesScreen({ onBack }: { readonly onBack: () => void }) {
  const deductibles = useDeductibles();
  const data = deductibles.data;
  return (
    <Screen>
      <ScreenHeader title={strings.deductibles.title} onBack={onBack} />
      <Text tone="textSecondary">{strings.deductibles.intro}</Text>
      <QueryState query={deductibles}>
        {(data?.items ?? []).length === 0 ? (
          <EmptyState
            icon="income"
            title={strings.deductibles.emptyTitle}
            body={strings.deductibles.emptyBody}
          />
        ) : (
          <>
            <Surface
              tone="emphasis"
              radius="xxl"
              padding="lg"
              accessibilityLabel={strings.deductibles.total(data?.year ?? 0)}
            >
              <Stack gap="xs">
                <Text tone="onEmphasis">{strings.deductibles.total(data?.year ?? 0)}</Text>
                <MoneyText cents={data?.total.cents ?? 0} variant="hero" tone="onEmphasis" />
              </Stack>
            </Surface>
            <Section title={strings.deductibles.title} card>
              {(data?.items ?? []).map((item) => (
                <ListRow
                  key={item.id}
                  title={`${item.merchant} · ${formatCurrency(item.amount.cents)}`}
                  subtitle={`${item.deductibleKind ? deductibleLabel[item.deductibleKind] : ''} · ${formatShortDate(item.occurredAt)}`}
                />
              ))}
            </Section>
          </>
        )}
      </QueryState>
    </Screen>
  );
}

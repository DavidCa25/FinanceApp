import {
  Button,
  ConfirmButton,
  formatCurrency,
  ListRow,
  MoneyText,
  Screen,
  ScreenHeader,
  Section,
  Stack,
  Surface,
  Text,
  TextField,
} from '@nido/ui';
import { useEffect, useState } from 'react';
import { useCurrentUser } from '@/features/auth';
import { QueryState } from '@/shared/components/query-state';
import { errorMessage } from '@/shared/data/result-query';
import { formatIsoDate } from '@/shared/format/dates';
import { moneyFromInput } from '@/shared/format/money-input';
import { useCoupleBalance, useRemoveSettlement, useSettle } from '../hooks/use-couple';
import { strings } from '../strings';

/** Saldo entre la pareja: quién le debe a quién y «quedar a mano». */
export function BalanceScreen({ onBack }: { readonly onBack: () => void }) {
  const overview = useCoupleBalance();
  const settle = useSettle();
  const removeSettlement = useRemoveSettlement();
  const myId = useCurrentUser()?.id;
  const data = overview.data;
  const nameOf = (id: string | null) => (id ? (data?.names.get(id) ?? '') : '');
  const [amount, setAmount] = useState('');

  useEffect(() => {
    if (data?.balance.debtor) setAmount(String(data.balance.amount.toPesos()));
  }, [data?.balance.debtor, data?.balance.amount]);

  const payment = moneyFromInput(amount);
  const { debtor, creditor } = data?.balance ?? { debtor: null, creditor: null };

  return (
    <Screen>
      <ScreenHeader title={strings.balance.title} onBack={onBack} />
      <Text tone="textSecondary">{strings.balance.intro}</Text>
      <QueryState query={overview}>
        {!data?.hasPartner ? (
          <Text tone="textSecondary">{strings.balance.noPartner}</Text>
        ) : (
          <Surface
            tone="emphasis"
            radius="xxl"
            padding="lg"
            accessibilityLabel={strings.balance.title}
          >
            <Stack gap="xs">
              <Text tone="onEmphasis">
                {debtor && creditor
                  ? strings.balance.owes(nameOf(debtor), nameOf(creditor))
                  : strings.balance.even}
              </Text>
              {debtor ? (
                <MoneyText cents={data.balance.amount.cents} variant="hero" tone="onEmphasis" />
              ) : null}
            </Stack>
          </Surface>
        )}
        {debtor && creditor ? (
          <Surface padding="md">
            <Stack gap="sm">
              <TextField
                label={strings.balance.settleAmount}
                hint={strings.balance.settleHint}
                value={amount}
                onChangeText={setAmount}
                inputMode="decimal"
              />
              {settle.error ? (
                <Text tone="danger" accessibilityRole="alert">
                  {errorMessage(settle.error)}
                </Text>
              ) : null}
              <Button
                label={strings.balance.settle}
                onPress={() =>
                  payment && settle.mutate({ fromUser: debtor, toUser: creditor, amount: payment })
                }
                disabled={!payment}
                loading={settle.isPending}
                fullWidth
              />
            </Stack>
          </Surface>
        ) : null}
        {(data?.settlements ?? []).length > 0 ? (
          <Section title={strings.balance.history} card>
            {(data?.settlements ?? []).map((settlement) => (
              <ListRow
                key={settlement.id}
                title={strings.balance.paid(nameOf(settlement.fromUser), nameOf(settlement.toUser))}
                subtitle={`${formatCurrency(settlement.amount.cents)} · ${formatIsoDate(settlement.paidOn.toISO())}`}
                {...(settlement.createdBy === myId
                  ? {
                      trailing: (
                        <ConfirmButton
                          label={strings.balance.remove}
                          question={strings.balance.removeQuestion}
                          confirmLabel={strings.balance.removeConfirm}
                          onConfirm={() => removeSettlement.mutate(settlement.id)}
                          loading={removeSettlement.isPending}
                        />
                      ),
                    }
                  : {})}
              />
            ))}
          </Section>
        ) : null}
      </QueryState>
    </Screen>
  );
}

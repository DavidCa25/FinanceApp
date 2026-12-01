import type { AccountOverview } from '@nido/application';
import { PaymentCard } from '@nido/ui';
import { Pressable } from 'react-native';
import { cardStyleFor } from '../card-styles';
import { useCardPhotoUrl } from '../hooks/use-accounts';
import { strings } from '../strings';

const PERCENT = 100;

/** Una cuenta dibujada como su tarjeta: ilustrada con su banco o con la foto real. */
export function AccountCard({
  overview,
  onPress,
}: {
  readonly overview: AccountOverview;
  readonly onPress?: () => void;
}) {
  const { account, usagePercent, highUsage } = overview;
  const style = cardStyleFor(account);
  const photo = useCardPhotoUrl(account.cardImagePath);
  const card = (
    <PaymentCard
      bank={account.institution ?? style.bank}
      name={account.name}
      kindLabel={strings.kindLabel[account.kind]}
      palette={style.palette}
      {...(account.last4 ? { last4: account.last4 } : {})}
      {...(photo.data ? { imageUrl: photo.data } : {})}
      {...(usagePercent !== null
        ? {
            usage: usagePercent / PERCENT,
            usageLabel: strings.list.highUsage(usagePercent),
            highUsage,
          }
        : {})}
    />
  );
  return onPress ? (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={strings.list.edit(account.name)}
    >
      {card}
    </Pressable>
  ) : (
    card
  );
}

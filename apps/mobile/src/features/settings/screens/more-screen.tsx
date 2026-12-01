import type { IconName } from '@nido/ui';
import { Icon, ListRow, Screen, ScreenHeader, Section } from '@nido/ui';
import { strings } from '../strings';

export type MoreDestination =
  | 'accounts'
  | 'movements'
  | 'incomes'
  | 'installments'
  | 'subscriptions'
  | 'budget'
  | 'goals'
  | 'birthdays'
  | 'alerts'
  | 'rules'
  | 'partner'
  | 'sources'
  | 'calendar'
  | 'settings';

const groups: ReadonlyArray<{
  title: string;
  items: ReadonlyArray<{ to: MoreDestination; label: string; icon: IconName }>;
}> = [
  {
    title: strings.more.money,
    items: [
      { to: 'accounts', label: strings.more.accounts, icon: 'card' },
      { to: 'movements', label: strings.more.movements, icon: 'inbox' },
      { to: 'incomes', label: strings.more.incomes, icon: 'income' },
      { to: 'installments', label: strings.more.installments, icon: 'card' },
      { to: 'subscriptions', label: strings.more.subscriptions, icon: 'wallet' },
    ],
  },
  {
    title: strings.more.planning,
    items: [
      { to: 'budget', label: strings.more.budget, icon: 'pie' },
      { to: 'goals', label: strings.more.goals, icon: 'goal' },
      { to: 'birthdays', label: strings.more.birthdays, icon: 'gift' },
    ],
  },
  {
    title: strings.more.alertsGroup,
    items: [
      { to: 'alerts', label: strings.more.alerts, icon: 'bell' },
      { to: 'rules', label: strings.more.rules, icon: 'settings' },
    ],
  },
  {
    title: strings.more.household,
    items: [
      { to: 'partner', label: strings.more.partner, icon: 'couple' },
      { to: 'sources', label: strings.more.sources, icon: 'bolt' },
      { to: 'calendar', label: strings.more.calendar, icon: 'calendar' },
      { to: 'settings', label: strings.more.settings, icon: 'settings' },
    ],
  },
];

/** Menú «Más»: acceso a todo lo que no está en la barra inferior. */
export function MoreScreen({
  onNavigate,
}: {
  readonly onNavigate: (destination: MoreDestination) => void;
}) {
  return (
    <Screen>
      <ScreenHeader title={strings.more.title} />
      {groups.map((group) => (
        <Section key={group.title} title={group.title} card>
          {group.items.map((item) => (
            <ListRow
              key={item.to}
              title={item.label}
              leading={<Icon name={item.icon} />}
              onPress={() => onNavigate(item.to)}
            />
          ))}
        </Section>
      ))}
    </Screen>
  );
}

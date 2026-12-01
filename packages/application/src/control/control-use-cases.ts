import {
  CalendarDate,
  detectRecurringCharges,
  err,
  type InstallmentStatus,
  installmentStatus,
  type Money,
  merchantKey,
  monthlyInstallmentCommitment,
  monthlyRecurringCost,
  ok,
  type Result,
  subscriptionKind,
} from '@nido/domain';
import type { Clock } from '../shared/clock';
import { type DataError, validationError } from '../shared/errors';
import type { TransactionRepository } from '../transactions/transaction';
import type {
  AlertItem,
  AlertRepository,
  CalendarLinkRepository,
  ChargeHistoryItem,
  DetectedSubscription,
  InstallmentInput,
  InstallmentRecord,
  InstallmentRepository,
  Person,
  PersonInput,
  PersonRepository,
  PushSubscriptionInput,
  PushSubscriptionRepository,
  RuleSettings,
  RuleSettingsRepository,
  SubscriptionDecision,
  SubscriptionDecisionRepository,
} from './control';

const HISTORY_DAYS = 400;
const MILLISECONDS_PER_DAY = 86_400_000;
const HISTORY_LIMIT = 2000;

// ----------------------------------------------------------------- Meses sin intereses

export interface InstallmentsOverview {
  readonly plans: ReadonlyArray<InstallmentStatus & { readonly record: InstallmentRecord }>;
  readonly monthlyCommitment: Money;
}

export class GetInstallments {
  constructor(
    private readonly installments: InstallmentRepository,
    private readonly clock: Clock,
  ) {}

  async execute(): Promise<Result<InstallmentsOverview, DataError>> {
    const plans = await this.installments.list();
    if (!plans.ok) return plans;
    const today = this.clock.today();
    return ok({
      plans: plans.value
        .map((record) => ({ ...installmentStatus(record, today), record }))
        .sort((a, b) => Number(a.isFinished) - Number(b.isFinished)),
      monthlyCommitment: monthlyInstallmentCommitment(plans.value, today),
    });
  }
}

const MIN_INSTALLMENT_MONTHS = 2;
const MAX_INSTALLMENT_MONTHS = 48;

export class SaveInstallment {
  constructor(private readonly installments: InstallmentRepository) {}

  /** Registra una compra a MSI nueva, o corrige una existente si recibe `id`. */
  execute(input: InstallmentInput, id?: string): Promise<Result<InstallmentRecord, DataError>> {
    if (!input.description.trim())
      return Promise.resolve(err(validationError('Ponle nombre a la compra.')));
    if (input.total.cents <= 0)
      return Promise.resolve(err(validationError('Escribe el total de la compra.')));
    if (input.months < MIN_INSTALLMENT_MONTHS || input.months > MAX_INSTALLMENT_MONTHS) {
      return Promise.resolve(err(validationError('Los meses van de 2 a 48.')));
    }
    const clean = { ...input, description: input.description.trim() };
    return id ? this.installments.update(id, clean) : this.installments.create(clean);
  }
}

export class RemoveInstallment {
  constructor(private readonly installments: InstallmentRepository) {}
  execute(id: string) {
    return this.installments.remove(id);
  }
}

// ----------------------------------------------------------------- Suscripciones

/** Detecta suscripciones y gastos anuales a partir del historial y lo que el hogar ya decidió. */
export const detectSubscriptions = (
  history: readonly ChargeHistoryItem[],
  decisions: ReadonlyMap<string, SubscriptionDecision>,
): DetectedSubscription[] =>
  detectRecurringCharges(
    history.map((item) => ({
      merchant: item.merchant,
      amount: item.amount,
      date: CalendarDate.parse(item.occurredAt.toISOString().slice(0, 10)),
    })),
  ).map((charge) => ({
    ...charge,
    kind: subscriptionKind(charge.merchant),
    monthlyCost: monthlyRecurringCost([charge]),
    decision: decisions.get(charge.merchantKey) ?? null,
  }));

export interface SubscriptionsOverview {
  readonly active: readonly DetectedSubscription[];
  readonly ignored: readonly DetectedSubscription[];
  readonly monthlyTotal: Money;
}

export class GetSubscriptions {
  constructor(
    private readonly transactions: TransactionRepository,
    private readonly decisions: SubscriptionDecisionRepository,
    private readonly clock: Clock,
  ) {}

  async execute(): Promise<Result<SubscriptionsOverview, DataError>> {
    const from = new Date(this.clock.now().getTime() - HISTORY_DAYS * MILLISECONDS_PER_DAY);
    const [history, decisions] = await Promise.all([
      this.transactions.list({ status: 'confirmed', from, limit: HISTORY_LIMIT }),
      this.decisions.list(),
    ]);
    if (!history.ok) return history;
    if (!decisions.ok) return decisions;
    const detected = detectSubscriptions(
      history.value.filter((transaction) => transaction.kind === 'expense'),
      decisions.value,
    );
    const isActive = (subscription: DetectedSubscription) =>
      subscription.decision === null || subscription.decision === 'keep';
    const active = detected
      .filter(isActive)
      .sort((a, b) => b.monthlyCost.cents - a.monthlyCost.cents);
    return ok({
      active,
      ignored: detected.filter((subscription) => !isActive(subscription)),
      monthlyTotal: monthlyRecurringCost(active),
    });
  }
}

export class DecideSubscription {
  constructor(private readonly decisions: SubscriptionDecisionRepository) {}
  execute(merchant: string, decision: SubscriptionDecision) {
    return this.decisions.decide(merchantKey(merchant), decision);
  }
}

// ----------------------------------------------------------------- Avisos

export class ListAlerts {
  constructor(private readonly alerts: AlertRepository) {}
  execute(): Promise<Result<AlertItem[], DataError>> {
    return this.alerts.list();
  }
}

export class MarkAlertsRead {
  constructor(private readonly alerts: AlertRepository) {}
  execute(ids: readonly string[]) {
    return ids.length === 0 ? Promise.resolve(ok(undefined)) : this.alerts.markRead(ids);
  }
}

const PERCENT_MAX = 100;
const LEAP_YEAR = 2000;

export class GetRuleSettings {
  constructor(private readonly settings: RuleSettingsRepository) {}
  execute(): Promise<Result<RuleSettings | null, DataError>> {
    return this.settings.get();
  }
}

export class SaveRuleSettings {
  constructor(private readonly settings: RuleSettingsRepository) {}

  execute(settings: RuleSettings): Promise<Result<void, DataError>> {
    const percents = [
      settings.creditVsIncomePercent,
      settings.cardLimitPercent,
      settings.installmentsVsIncomePercent,
    ];
    if (percents.some((value) => !Number.isInteger(value) || value < 1 || value > PERCENT_MAX)) {
      return Promise.resolve(err(validationError('Los porcentajes van de 1 a 100.')));
    }
    if (settings.smallSpendCap.cents <= 0 || settings.smallSpendMaxTicket.cents <= 0) {
      return Promise.resolve(err(validationError('Los topes deben ser mayores a cero.')));
    }
    return this.settings.save(settings);
  }
}

export class EnablePushNotifications {
  constructor(private readonly subscriptions: PushSubscriptionRepository) {}
  execute(subscription: PushSubscriptionInput) {
    return this.subscriptions.save(subscription);
  }
}

export class DisablePushNotifications {
  constructor(private readonly subscriptions: PushSubscriptionRepository) {}
  execute(endpoint: string) {
    return this.subscriptions.remove(endpoint);
  }
}

// ----------------------------------------------------------------- Cumpleaños y calendario

export interface UpcomingBirthday {
  readonly person: Person;
  readonly date: CalendarDate;
  readonly daysUntil: number;
  /** Años que cumple, si se sabe el año de nacimiento. */
  readonly turning: number | null;
}

/** Próximo cumpleaños; el 29 de febrero se celebra el 28 en años no bisiestos. */
export const nextBirthday = (person: Person, today: CalendarDate): UpcomingBirthday => {
  const inYear = (year: number) =>
    CalendarDate.of(
      year,
      person.birthMonth,
      Math.min(person.birthDay, CalendarDate.lastDayOfMonth(year, person.birthMonth).day),
    );
  const thisYear = inYear(today.year);
  const date = thisYear.isBefore(today) ? inYear(today.year + 1) : thisYear;
  return {
    person,
    date,
    daysUntil: today.daysUntil(date),
    turning: person.birthYear ? date.year - person.birthYear : null,
  };
};

export class ListBirthdays {
  constructor(
    private readonly people: PersonRepository,
    private readonly clock: Clock,
  ) {}

  async execute(): Promise<Result<UpcomingBirthday[], DataError>> {
    const people = await this.people.list();
    if (!people.ok) return people;
    const today = this.clock.today();
    return ok(
      people.value
        .map((person) => nextBirthday(person, today))
        .sort((a, b) => a.daysUntil - b.daysUntil),
    );
  }
}

export class SavePerson {
  constructor(private readonly people: PersonRepository) {}

  execute(input: PersonInput, id?: string): Promise<Result<Person, DataError>> {
    if (!input.name.trim()) return Promise.resolve(err(validationError('Escribe el nombre.')));
    // Sin año se valida contra un año bisiesto para aceptar el 29 de febrero.
    const lastDay = CalendarDate.lastDayOfMonth(input.birthYear ?? LEAP_YEAR, input.birthMonth).day;
    if (input.birthDay < 1 || input.birthDay > lastDay) {
      return Promise.resolve(err(validationError('Esa fecha no existe.')));
    }
    return this.people.save({ ...input, name: input.name.trim() }, id);
  }
}

export class RemovePerson {
  constructor(private readonly people: PersonRepository) {}
  execute(id: string) {
    return this.people.remove(id);
  }
}

export class CreateCalendarLink {
  constructor(
    private readonly links: CalendarLinkRepository,
    private readonly calendarBaseUrl: string,
  ) {}

  async execute(): Promise<
    Result<{ readonly httpsUrl: string; readonly webcalUrl: string }, DataError>
  > {
    const token = await this.links.createToken();
    if (!token.ok) return token;
    const httpsUrl = `${this.calendarBaseUrl}/${token.value}.ics`;
    return ok({ httpsUrl, webcalUrl: httpsUrl.replace(/^https?:/, 'webcal:') });
  }
}

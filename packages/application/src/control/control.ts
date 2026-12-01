import type {
  AlertSeverity,
  CategoryId,
  InstallmentPlan,
  Money,
  RecurringCharge,
  Result,
  SubscriptionKind,
} from '@nido/domain';
import type { DataError } from '../shared/errors';

// ----------------------------------------------------------------- Meses sin intereses

export interface InstallmentRecord extends InstallmentPlan {
  readonly accountId: string | null;
  readonly visibility: 'shared' | 'private';
}

export type InstallmentInput = Omit<InstallmentRecord, 'id'>;

export interface InstallmentRepository {
  list(): Promise<Result<InstallmentRecord[], DataError>>;
  create(input: InstallmentInput): Promise<Result<InstallmentRecord, DataError>>;
  update(id: string, input: InstallmentInput): Promise<Result<InstallmentRecord, DataError>>;
  remove(id: string): Promise<Result<void, DataError>>;
}

// ----------------------------------------------------------------- Suscripciones

export type SubscriptionDecision = 'keep' | 'ignored' | 'cancelled';

export interface DetectedSubscription extends RecurringCharge {
  readonly kind: SubscriptionKind;
  readonly monthlyCost: Money;
  readonly decision: SubscriptionDecision | null;
}

export interface SubscriptionDecisionRepository {
  list(): Promise<Result<ReadonlyMap<string, SubscriptionDecision>, DataError>>;
  decide(merchantKey: string, decision: SubscriptionDecision): Promise<Result<void, DataError>>;
}

/** Lo mínimo de un gasto para detectar suscripciones. */
export interface ChargeHistoryItem {
  readonly merchant: string;
  readonly amount: Money;
  readonly occurredAt: Date;
  readonly categoryId: CategoryId | null;
}

// ----------------------------------------------------------------- Avisos

export interface AlertItem {
  readonly id: string;
  readonly ruleId: string;
  readonly severity: AlertSeverity;
  readonly title: string;
  readonly body: string;
  readonly createdAt: Date;
  readonly read: boolean;
}

export interface AlertRepository {
  list(): Promise<Result<AlertItem[], DataError>>;
  markRead(ids: readonly string[]): Promise<Result<void, DataError>>;
}

export interface RuleSettings {
  readonly creditVsIncomePercent: number;
  readonly cardLimitPercent: number;
  readonly installmentsVsIncomePercent: number;
  readonly maxSubscriptionsPerKind: number;
  readonly paymentReminderDays: number;
  readonly smallSpendCap: Money;
  readonly smallSpendMaxTicket: Money;
}

export interface RuleSettingsRepository {
  get(): Promise<Result<RuleSettings | null, DataError>>;
  save(settings: RuleSettings): Promise<Result<void, DataError>>;
}

export interface PushSubscriptionInput {
  readonly endpoint: string;
  readonly p256dh: string;
  readonly auth: string;
}

export interface PushSubscriptionRepository {
  save(subscription: PushSubscriptionInput): Promise<Result<void, DataError>>;
  remove(endpoint: string): Promise<Result<void, DataError>>;
}

// ----------------------------------------------------------------- Cumpleaños y calendario

export interface Person {
  readonly id: string;
  readonly name: string;
  readonly relation: string | null;
  readonly birthMonth: number;
  readonly birthDay: number;
  readonly birthYear: number | null;
  readonly giftBudget: Money | null;
  readonly visibility: 'shared' | 'private';
}

export type PersonInput = Omit<Person, 'id'>;

export interface PersonRepository {
  list(): Promise<Result<Person[], DataError>>;
  save(input: PersonInput, id?: string): Promise<Result<Person, DataError>>;
  remove(id: string): Promise<Result<void, DataError>>;
}

export interface CalendarLinkRepository {
  /** Crea una liga nueva (la anterior deja de funcionar) y devuelve el token en claro. */
  createToken(): Promise<Result<string, DataError>>;
}

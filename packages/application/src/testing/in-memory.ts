import {
  type AnnualExpense,
  type BudgetConcept,
  CalendarDate,
  type CategoryId,
  type DailyTip,
  domainError,
  err,
  type LearnedCategory,
  Money,
  ok,
  type Result,
  type TipFeedback,
} from '@nido/domain';
import type { Account, AccountInput, AccountRepository } from '../accounts/account';
import type { StoredTip, TipRepository } from '../advisor/advisor';
import type {
  CaptureRepository,
  LearnedTemplate,
  NewLearnedTemplate,
  UnrecognizedEvent,
} from '../capture/capture';
import type {
  AccountLifecycle,
  CardImageStorage,
  OfflineQueue,
  QueuedEntry,
  ReceiptStorage,
} from '../closing/closing';
import type {
  AlertItem,
  AlertRepository,
  CalendarLinkRepository,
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
} from '../control/control';
import type {
  LoanInput,
  LoanRecord,
  LoanRepository,
  SettlementInput,
  SettlementRecord,
  SettlementRepository,
} from '../couple/couple';
import {
  type Household,
  type HouseholdError,
  type HouseholdInvite,
  type HouseholdRepository,
  MAX_HOUSEHOLD_MEMBERS,
} from '../household/household';
import type { IngestToken, IngestTokenRepository } from '../ingest/ingest-token';
import type {
  BudgetRepository,
  Goal,
  GoalChanges,
  GoalInput,
  GoalRepository,
  Income,
  IncomeInput,
  IncomeRepository,
  MemberPaySchedule,
  PayScheduleRepository,
} from '../planning/planning';
import type { Project, ProjectInput, ProjectRepository } from '../projects/projects';
import type { Clock } from '../shared/clock';
import type { DataError } from '../shared/errors';
import type {
  Category,
  CategoryRepository,
  NewCategory,
  NewTransaction,
  Transaction,
  TransactionChanges,
  TransactionFilter,
  TransactionRepository,
  TransactionStatus,
} from '../transactions/transaction';
import type {
  AnnualExpenseInput,
  AnnualExpenseRepository,
  Investment,
  InvestmentInput,
  InvestmentRepository,
  MoneyDate,
  MoneyDateRepository,
  NetWorthHistoryRepository,
  NetWorthSnapshot,
} from '../wealth/wealth';

/**
 * Dobles en memoria de los puertos. Sirven para probar casos de uso y pantallas sin red ni base de datos.
 */

const notFound = (what: string): DataError => domainError('NOT_FOUND', `${what} no existe`);

let sequence = 0;
const nextId = (prefix: string) => `${prefix}-${++sequence}`;

export class FixedClock implements Clock {
  constructor(private readonly isoDateTime: string) {}

  now(): Date {
    return new Date(this.isoDateTime);
  }

  today(): CalendarDate {
    return CalendarDate.parse(this.isoDateTime.slice(0, 10));
  }
}

export class InMemoryTransactionRepository implements TransactionRepository {
  readonly items: Transaction[] = [];

  constructor(private readonly userId = 'user-1') {}

  async list(filter: TransactionFilter): Promise<Result<Transaction[], DataError>> {
    const search = filter.search?.toLowerCase();
    const matches = this.items.filter(
      (t) =>
        (!filter.status || t.status === filter.status) &&
        (!filter.from || t.occurredAt >= filter.from) &&
        (!filter.to || t.occurredAt <= filter.to) &&
        (!filter.projectId || t.projectId === filter.projectId) &&
        (!search || t.merchant.toLowerCase().includes(search)),
    );
    return ok(
      matches
        .sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime())
        .slice(0, filter.limit),
    );
  }

  async findById(id: string): Promise<Result<Transaction, DataError>> {
    const found = this.items.find((t) => t.id === id);
    return found ? ok(found) : err(notFound('Movimiento'));
  }

  async create(input: NewTransaction): Promise<Result<Transaction, DataError>> {
    const transaction: Transaction = {
      ...input,
      id: nextId('tx'),
      createdBy: this.userId,
      paidBy: this.userId,
      location: null,
    };
    this.items.push(transaction);
    return ok(transaction);
  }

  async update(id: string, changes: TransactionChanges): Promise<Result<Transaction, DataError>> {
    const index = this.items.findIndex((t) => t.id === id);
    const current = this.items[index];
    if (!current) return err(notFound('Movimiento'));
    const { deductibleKind, projectId, receiptPath, ...rest } = changes;
    const {
      deductibleKind: _deductible,
      projectId: _project,
      receiptPath: _receipt,
      ...base
    } = { ...current, ...rest };
    // Los campos opcionales se borran con null y se conservan con undefined.
    const keep = <T>(next: T | null | undefined, previous: T | undefined) =>
      next === undefined ? previous : next;
    const kind = keep(deductibleKind, current.deductibleKind);
    const project = keep(projectId, current.projectId);
    const receipt = keep(receiptPath, current.receiptPath);
    const updated: Transaction = {
      ...base,
      ...(kind ? { deductibleKind: kind } : {}),
      ...(project ? { projectId: project } : {}),
      ...(receipt ? { receiptPath: receipt } : {}),
    };
    this.items[index] = updated;
    return ok(updated);
  }

  async setStatus(
    ids: readonly string[],
    status: TransactionStatus,
  ): Promise<Result<void, DataError>> {
    for (const id of ids) {
      const index = this.items.findIndex((t) => t.id === id);
      const current = this.items[index];
      if (current) this.items[index] = { ...current, status };
    }
    return ok(undefined);
  }

  async clearDuplicateFlag(id: string): Promise<Result<void, DataError>> {
    const index = this.items.findIndex((t) => t.id === id);
    const current = this.items[index];
    if (!current) return err(notFound('Movimiento'));
    if (current.capture) {
      this.items[index] = {
        ...current,
        capture: { ...current.capture, possibleDuplicateOf: null },
      };
    }
    return ok(undefined);
  }
}

export class InMemoryCaptureRepository implements CaptureRepository {
  readonly events: Array<UnrecognizedEvent & { status: string; transactionId: string | null }> = [];
  readonly templates: LearnedTemplate[] = [];
  readonly categories: LearnedCategory[] = [];

  async listUnrecognized(): Promise<Result<UnrecognizedEvent[], DataError>> {
    return ok(this.events.filter((event) => event.status === 'unrecognized'));
  }

  async markEvent(
    id: string,
    status: 'processed' | 'ignored',
    transactionId: string | null,
  ): Promise<Result<void, DataError>> {
    const event = this.events.find((candidate) => candidate.id === id);
    if (!event) return err(notFound('Aviso'));
    event.status = status;
    event.transactionId = transactionId;
    return ok(undefined);
  }

  async saveTemplate(template: NewLearnedTemplate): Promise<Result<LearnedTemplate, DataError>> {
    const saved = { ...template, id: nextId('tpl') };
    this.templates.push(saved);
    return ok(saved);
  }

  async listTemplates(): Promise<Result<LearnedTemplate[], DataError>> {
    return ok([...this.templates]);
  }

  async deleteTemplate(id: string): Promise<Result<void, DataError>> {
    const index = this.templates.findIndex((template) => template.id === id);
    if (index >= 0) this.templates.splice(index, 1);
    return ok(undefined);
  }

  async learnCategory(
    merchantKey: string,
    categoryId: CategoryId,
  ): Promise<Result<void, DataError>> {
    const index = this.categories.findIndex((rule) => rule.merchantKey === merchantKey);
    const rule = { merchantKey, categoryId };
    if (index >= 0) this.categories[index] = rule;
    else this.categories.push(rule);
    return ok(undefined);
  }

  async listLearnedCategories(): Promise<Result<LearnedCategory[], DataError>> {
    return ok([...this.categories]);
  }
}

export const DEFAULT_TEST_CATEGORIES: Category[] = [
  { id: 'groceries', name: 'Súper', concept: 'variable', isSmallSpend: false, custom: false },
  { id: 'small-spend', name: 'Hormiga', concept: 'variable', isSmallSpend: true, custom: false },
  { id: 'home', name: 'Hogar y renta', concept: 'fixed', isSmallSpend: false, custom: false },
  { id: 'fun', name: 'Diversión', concept: 'fun', isSmallSpend: false, custom: false },
  { id: 'health', name: 'Salud', concept: 'health', isSmallSpend: false, custom: false },
];

const UUID_HEX_DIGITS = 12;

/** Catálogo en memoria: el general más las categorías propias que se creen en la prueba. */
export class StaticCategoryRepository implements CategoryRepository {
  readonly categories: Category[];
  private created = 0;

  constructor(categories: Category[] = DEFAULT_TEST_CATEGORIES) {
    this.categories = [...categories];
  }

  async list(): Promise<Result<Category[], DataError>> {
    return ok([...this.categories]);
  }

  async create(input: NewCategory): Promise<Result<Category, DataError>> {
    this.created += 1;
    const suffix = String(this.created).padStart(UUID_HEX_DIGITS, '0');
    const category: Category = {
      ...input,
      id: `custom-00000000-0000-0000-0000-${suffix}`,
      custom: true,
    };
    this.categories.push(category);
    return ok(category);
  }

  async update(id: CategoryId, input: NewCategory): Promise<Result<Category, DataError>> {
    const index = this.categories.findIndex((category) => category.id === id && category.custom);
    const current = this.categories[index];
    if (!current) return err(notFound('Categoría'));
    const updated: Category = { ...current, ...input };
    this.categories[index] = updated;
    return ok(updated);
  }

  async remove(id: CategoryId): Promise<Result<void, DataError>> {
    const index = this.categories.findIndex((category) => category.id === id && category.custom);
    if (index >= 0) this.categories.splice(index, 1);
    return ok(undefined);
  }
}

export class InMemoryIncomeRepository implements IncomeRepository {
  readonly items: Income[] = [];

  constructor(private readonly userId = 'user-1') {}

  async listHousehold(): Promise<Result<Income[], DataError>> {
    return ok([...this.items]);
  }

  async save(input: IncomeInput, id?: string): Promise<Result<Income, DataError>> {
    const income: Income = { ...input, id: id ?? nextId('income'), userId: this.userId };
    const index = this.items.findIndex((item) => item.id === id);
    if (index >= 0) this.items[index] = income;
    else this.items.push(income);
    return ok(income);
  }

  async remove(id: string): Promise<Result<void, DataError>> {
    const index = this.items.findIndex((item) => item.id === id);
    if (index >= 0) this.items.splice(index, 1);
    return ok(undefined);
  }
}

export class InMemoryPayScheduleRepository implements PayScheduleRepository {
  readonly items: MemberPaySchedule[] = [];

  constructor(private readonly userId = 'user-1') {}

  async listHousehold(): Promise<Result<MemberPaySchedule[], DataError>> {
    return ok([...this.items]);
  }

  async replaceMine(
    record: MemberPaySchedule['record'],
    closePreviousOn: CalendarDate,
  ): Promise<Result<void, DataError>> {
    for (const [index, item] of this.items.entries()) {
      if (item.userId === this.userId && item.record.effectiveTo === null) {
        this.items[index] = {
          ...item,
          record: { ...item.record, effectiveTo: closePreviousOn.toISO() },
        };
      }
    }
    this.items.push({ id: nextId('schedule'), userId: this.userId, record });
    return ok(undefined);
  }
}

export class InMemoryBudgetRepository implements BudgetRepository {
  allocations: Partial<Record<BudgetConcept, Money>> = {};

  async getAllocations(): Promise<Result<Partial<Record<BudgetConcept, Money>>, DataError>> {
    return ok({ ...this.allocations });
  }

  async saveAllocations(
    allocations: Partial<Record<BudgetConcept, Money>>,
  ): Promise<Result<void, DataError>> {
    this.allocations = { ...this.allocations, ...allocations };
    return ok(undefined);
  }
}

export class InMemoryGoalRepository implements GoalRepository {
  readonly items: Goal[] = [];

  constructor(private readonly userId = 'user-1') {}

  async list(): Promise<Result<Goal[], DataError>> {
    return ok([...this.items]);
  }

  async findById(id: string): Promise<Result<Goal, DataError>> {
    const goal = this.items.find((item) => item.id === id);
    return goal ? ok(goal) : err(notFound('Meta'));
  }

  async create(input: GoalInput): Promise<Result<Goal, DataError>> {
    const goal: Goal = {
      ...input,
      id: nextId('goal'),
      createdBy: this.userId,
      milestones: input.milestones.map((milestone) => ({ ...milestone, id: nextId('milestone') })),
      contributions: input.saved.isZero()
        ? []
        : [
            {
              id: nextId('contribution'),
              amount: input.saved,
              on: input.dueDate,
              createdBy: this.userId,
            },
          ],
    };
    this.items.push(goal);
    return ok(goal);
  }

  async addContribution(
    goalId: string,
    amount: Money,
    on: CalendarDate,
  ): Promise<Result<void, DataError>> {
    const index = this.items.findIndex((item) => item.id === goalId);
    const goal = this.items[index];
    if (!goal) return err(notFound('Meta'));
    const contribution = { id: nextId('contribution'), amount, on, createdBy: this.userId };
    this.items[index] = {
      ...goal,
      saved: goal.saved.add(amount),
      contributions: [contribution, ...goal.contributions],
    };
    return ok(undefined);
  }

  async update(id: string, input: GoalChanges): Promise<Result<Goal, DataError>> {
    const index = this.items.findIndex((item) => item.id === id);
    const goal = this.items[index];
    if (!goal) return err(notFound('Meta'));
    const updated: Goal = {
      ...goal,
      name: input.name,
      target: input.target,
      dueDate: input.dueDate,
      scope: input.scope,
      project: input.project,
      milestones: input.milestones.map((milestone) => ({ ...milestone, id: nextId('milestone') })),
    };
    this.items[index] = updated;
    return ok(updated);
  }

  async removeContribution(contributionId: string): Promise<Result<void, DataError>> {
    this.items.forEach((goal, index) => {
      const removed = goal.contributions.find((item) => item.id === contributionId);
      if (!removed) return;
      this.items[index] = {
        ...goal,
        saved: goal.saved.subtract(removed.amount),
        contributions: goal.contributions.filter((item) => item.id !== contributionId),
      };
    });
    return ok(undefined);
  }

  async archive(id: string): Promise<Result<void, DataError>> {
    const index = this.items.findIndex((item) => item.id === id);
    if (index >= 0) this.items.splice(index, 1);
    return ok(undefined);
  }
}

export class InMemoryAccountRepository implements AccountRepository {
  readonly items: Account[] = [];

  constructor(private readonly userId = 'user-1') {}

  async list(): Promise<Result<Account[], DataError>> {
    return ok([...this.items]);
  }

  async create(input: AccountInput): Promise<Result<Account, DataError>> {
    const account: Account = { ...input, id: nextId('account'), ownerId: this.userId };
    this.items.push(account);
    return ok(account);
  }

  async update(id: string, input: AccountInput): Promise<Result<Account, DataError>> {
    const index = this.items.findIndex((item) => item.id === id);
    if (index < 0) return err(notFound('Cuenta'));
    const account: Account = { ...input, id, ownerId: this.userId };
    this.items[index] = account;
    return ok(account);
  }

  async archive(id: string): Promise<Result<void, DataError>> {
    const index = this.items.findIndex((item) => item.id === id);
    if (index >= 0) this.items.splice(index, 1);
    return ok(undefined);
  }
}

export class InMemoryHouseholdRepository implements HouseholdRepository {
  household: Household | null = null;
  readonly invites = new Map<string, string>();
  /** Códigos que generó la pareja en su propio hogar. */
  readonly partnerInvites = new Map<string, Household>();

  constructor(private readonly user = { id: 'user-1', name: 'David' }) {}

  async findMine(): Promise<Result<Household | null, DataError>> {
    return ok(this.household);
  }

  async rename(name: string): Promise<Result<void, DataError>> {
    if (!this.household) return err(notFound('Hogar'));
    this.household = { ...this.household, name };
    return ok(undefined);
  }

  async create(name: string): Promise<Result<string, HouseholdError>> {
    if (this.household) return err(domainError('ALREADY_IN_HOUSEHOLD', 'Ya tienes un hogar.'));
    this.household = {
      id: nextId('household'),
      name,
      defaultSplit: 'proportional',
      members: [{ userId: this.user.id, displayName: this.user.name, role: 'owner' }],
    };
    return ok(this.household.id);
  }

  async createInvite(): Promise<Result<HouseholdInvite, HouseholdError>> {
    if (!this.household) return err(domainError('NOT_IN_HOUSEHOLD', 'Primero crea tu hogar.'));
    const code = 'ABC234';
    this.invites.set(code, this.household.id);
    return ok({ code, expiresAt: new Date(Date.now() + 86_400_000) });
  }

  async join(code: string): Promise<Result<string, HouseholdError>> {
    const householdId = this.invites.get(code);
    if (!householdId) return err(domainError('INVALID_INVITE', 'Código inválido.'));
    return ok(householdId);
  }

  async moveToHousehold(code: string): Promise<Result<string, HouseholdError>> {
    const target = this.partnerInvites.get(code);
    if (!target) return err(domainError('INVALID_INVITE', 'Código inválido.'));
    if (target.id === this.household?.id) {
      return err(domainError('ALREADY_IN_HOUSEHOLD', 'Ya perteneces a ese hogar.'));
    }
    if ((this.household?.members.length ?? 0) > 1) {
      return err(domainError('HOUSEHOLD_NOT_EMPTY', 'Tu hogar ya tiene a tu pareja.'));
    }
    if (target.members.length >= MAX_HOUSEHOLD_MEMBERS) {
      return err(domainError('HOUSEHOLD_FULL', 'Ese hogar ya está completo.'));
    }
    const me = { userId: this.user.id, displayName: this.user.name, role: 'member' as const };
    this.household = { ...target, members: [...target.members, me] };
    this.partnerInvites.delete(code);
    return ok(target.id);
  }
}

export class InMemoryIngestTokenRepository implements IngestTokenRepository {
  readonly items: IngestToken[] = [];

  async list(): Promise<Result<IngestToken[], DataError>> {
    return ok([...this.items]);
  }

  async create(name: string): Promise<Result<string, DataError>> {
    this.items.push({
      id: nextId('token'),
      name,
      createdAt: new Date(),
      lastUsedAt: null,
      revoked: false,
    });
    return ok(`nido_${'a'.repeat(48)}`);
  }

  async revoke(id: string): Promise<Result<void, DataError>> {
    const index = this.items.findIndex((item) => item.id === id);
    const token = this.items[index];
    if (token) this.items[index] = { ...token, revoked: true };
    return ok(undefined);
  }
}

/** Atajo para crear montos en pruebas. */
export const pesos = (amount: number): Money => {
  const result = Money.fromPesos(amount);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
};

export class InMemoryInstallmentRepository implements InstallmentRepository {
  readonly items: InstallmentRecord[] = [];

  async list(): Promise<Result<InstallmentRecord[], DataError>> {
    return ok([...this.items]);
  }

  async create(input: InstallmentInput): Promise<Result<InstallmentRecord, DataError>> {
    const record = { ...input, id: nextId('msi') };
    this.items.push(record);
    return ok(record);
  }

  async update(id: string, input: InstallmentInput): Promise<Result<InstallmentRecord, DataError>> {
    const index = this.items.findIndex((item) => item.id === id);
    if (index < 0) return err(notFound('Compra a MSI'));
    const record = { ...input, id };
    this.items[index] = record;
    return ok(record);
  }

  async remove(id: string): Promise<Result<void, DataError>> {
    const index = this.items.findIndex((item) => item.id === id);
    if (index >= 0) this.items.splice(index, 1);
    return ok(undefined);
  }
}

export class InMemorySubscriptionDecisionRepository implements SubscriptionDecisionRepository {
  readonly decisions = new Map<string, SubscriptionDecision>();

  async list(): Promise<Result<ReadonlyMap<string, SubscriptionDecision>, DataError>> {
    return ok(new Map(this.decisions));
  }

  async decide(
    merchantKey: string,
    decision: SubscriptionDecision,
  ): Promise<Result<void, DataError>> {
    this.decisions.set(merchantKey, decision);
    return ok(undefined);
  }
}

export class InMemoryAlertRepository implements AlertRepository {
  readonly items: AlertItem[] = [];

  async list(): Promise<Result<AlertItem[], DataError>> {
    return ok([...this.items]);
  }

  async markRead(ids: readonly string[]): Promise<Result<void, DataError>> {
    for (const [index, item] of this.items.entries()) {
      if (ids.includes(item.id)) this.items[index] = { ...item, read: true };
    }
    return ok(undefined);
  }
}

export class InMemoryRuleSettingsRepository implements RuleSettingsRepository {
  settings: RuleSettings | null = null;

  async get(): Promise<Result<RuleSettings | null, DataError>> {
    return ok(this.settings);
  }

  async save(settings: RuleSettings): Promise<Result<void, DataError>> {
    this.settings = settings;
    return ok(undefined);
  }
}

export class InMemoryPushSubscriptionRepository implements PushSubscriptionRepository {
  readonly items: PushSubscriptionInput[] = [];

  async save(subscription: PushSubscriptionInput): Promise<Result<void, DataError>> {
    this.items.push(subscription);
    return ok(undefined);
  }

  async remove(endpoint: string): Promise<Result<void, DataError>> {
    const index = this.items.findIndex((item) => item.endpoint === endpoint);
    if (index >= 0) this.items.splice(index, 1);
    return ok(undefined);
  }
}

export class InMemoryPersonRepository implements PersonRepository {
  readonly items: Person[] = [];

  async list(): Promise<Result<Person[], DataError>> {
    return ok([...this.items]);
  }

  async save(input: PersonInput, id?: string): Promise<Result<Person, DataError>> {
    const person = { ...input, id: id ?? nextId('person') };
    const index = this.items.findIndex((item) => item.id === person.id);
    if (index >= 0) this.items[index] = person;
    else this.items.push(person);
    return ok(person);
  }

  async remove(id: string): Promise<Result<void, DataError>> {
    const index = this.items.findIndex((item) => item.id === id);
    if (index >= 0) this.items.splice(index, 1);
    return ok(undefined);
  }
}

export class InMemoryCalendarLinkRepository implements CalendarLinkRepository {
  created = 0;

  async createToken(): Promise<Result<string, DataError>> {
    this.created += 1;
    return ok(`cal_${String(this.created).padStart(48, '0')}`);
  }
}

export class InMemorySettlementRepository implements SettlementRepository {
  readonly items: SettlementRecord[] = [];
  async list(): Promise<Result<SettlementRecord[], DataError>> {
    return ok([...this.items]);
  }
  constructor(private readonly userId = 'user-1') {}
  async create(input: SettlementInput): Promise<Result<SettlementRecord, DataError>> {
    const record = { ...input, id: nextId('settle'), createdBy: this.userId };
    this.items.push(record);
    return ok(record);
  }
  async remove(id: string): Promise<Result<void, DataError>> {
    const index = this.items.findIndex((item) => item.id === id);
    if (index >= 0) this.items.splice(index, 1);
    return ok(undefined);
  }
}

/** Fecha fija de los abonos en memoria (las pruebas no dependen de ella). */
const PAYMENT_DATE = CalendarDate.parse('2026-12-08');

export class InMemoryLoanRepository implements LoanRepository {
  readonly items: LoanRecord[] = [];
  async list(): Promise<Result<LoanRecord[], DataError>> {
    return ok([...this.items]);
  }
  async create(input: LoanInput): Promise<Result<LoanRecord, DataError>> {
    const record = { ...input, id: nextId('loan'), payments: [] };
    this.items.push(record);
    return ok(record);
  }
  async addPayment(loanId: string, amount: Money): Promise<Result<void, DataError>> {
    const index = this.items.findIndex((loan) => loan.id === loanId);
    const loan = this.items[index];
    if (!loan) return err(notFound('Préstamo'));
    const payment = { id: nextId('payment'), amount, paidOn: PAYMENT_DATE };
    this.items[index] = { ...loan, payments: [...loan.payments, payment] };
    return ok(undefined);
  }
  async update(id: string, input: LoanInput): Promise<Result<LoanRecord, DataError>> {
    const index = this.items.findIndex((loan) => loan.id === id);
    const loan = this.items[index];
    if (!loan) return err(notFound('Préstamo'));
    const updated = { ...loan, ...input };
    this.items[index] = updated;
    return ok(updated);
  }
  async removePayment(paymentId: string): Promise<Result<void, DataError>> {
    this.items.forEach((loan, index) => {
      this.items[index] = {
        ...loan,
        payments: loan.payments.filter((payment) => payment.id !== paymentId),
      };
    });
    return ok(undefined);
  }
  async remove(id: string): Promise<Result<void, DataError>> {
    const index = this.items.findIndex((loan) => loan.id === id);
    if (index >= 0) this.items.splice(index, 1);
    return ok(undefined);
  }
}

class InMemoryList<T extends { id: string }, Input> {
  readonly items: T[] = [];
  constructor(private readonly build: (input: Input, id: string) => T) {}
  async list(): Promise<Result<T[], DataError>> {
    return ok([...this.items]);
  }
  async save(input: Input, id?: string): Promise<Result<T, DataError>> {
    const item = this.build(input, id ?? nextId('item'));
    const index = this.items.findIndex((candidate) => candidate.id === item.id);
    if (index >= 0) this.items[index] = item;
    else this.items.push(item);
    return ok(item);
  }
  async remove(id: string): Promise<Result<void, DataError>> {
    const index = this.items.findIndex((item) => item.id === id);
    if (index >= 0) this.items.splice(index, 1);
    return ok(undefined);
  }
}

export class InMemoryAnnualExpenseRepository
  extends InMemoryList<AnnualExpense, AnnualExpenseInput>
  implements AnnualExpenseRepository
{
  constructor() {
    super((input, id) => ({ ...input, id }));
  }
}

export class InMemoryInvestmentRepository
  extends InMemoryList<Investment, InvestmentInput>
  implements InvestmentRepository
{
  constructor(ownerId = 'user-1') {
    super((input, id) => ({ ...input, id, ownerId, updatedAt: new Date('2026-12-06T12:00:00') }));
  }
}

export class InMemoryNetWorthHistoryRepository implements NetWorthHistoryRepository {
  readonly items: NetWorthSnapshot[] = [];
  async list(): Promise<Result<NetWorthSnapshot[], DataError>> {
    return ok([...this.items]);
  }
}

export class InMemoryMoneyDateRepository implements MoneyDateRepository {
  readonly items: MoneyDate[] = [];
  async list(): Promise<Result<MoneyDate[], DataError>> {
    return ok([...this.items].reverse());
  }
  async create(agreements: string, heldOn: CalendarDate): Promise<Result<MoneyDate, DataError>> {
    const item = { id: nextId('date'), agreements, heldOn };
    this.items.push(item);
    return ok(item);
  }
  async update(id: string, agreements: string): Promise<Result<MoneyDate, DataError>> {
    const index = this.items.findIndex((item) => item.id === id);
    const current = this.items[index];
    if (!current) return err(notFound('Cita de dinero'));
    const updated = { ...current, agreements };
    this.items[index] = updated;
    return ok(updated);
  }
}

export class InMemoryTipRepository implements TipRepository {
  readonly items: StoredTip[] = [];
  async history(): Promise<Result<StoredTip[], DataError>> {
    return ok([...this.items].sort((a, b) => b.date.compareTo(a.date)));
  }
  async saveForDate(tip: DailyTip, date: CalendarDate): Promise<Result<StoredTip, DataError>> {
    const existing = this.items.find((item) => item.date.equals(date));
    if (existing) return ok(existing);
    const stored = { ...tip, id: nextId('tip'), date, feedback: null, baseline: null };
    this.items.push(stored);
    return ok(stored);
  }
  async answer(
    id: string,
    feedback: TipFeedback,
    baseline: number | null,
  ): Promise<Result<void, DataError>> {
    const index = this.items.findIndex((item) => item.id === id);
    const tip = this.items[index];
    if (!tip) return err(notFound('Consejo'));
    this.items[index] = { ...tip, feedback, baseline };
    return ok(undefined);
  }
}

export class InMemoryProjectRepository implements ProjectRepository {
  readonly items: Project[] = [];
  async list(): Promise<Result<Project[], DataError>> {
    return ok([...this.items]);
  }
  async create(input: ProjectInput): Promise<Result<Project, DataError>> {
    const project = { ...input, id: nextId('project') };
    this.items.push(project);
    return ok(project);
  }
  async update(id: string, input: ProjectInput): Promise<Result<Project, DataError>> {
    const index = this.items.findIndex((project) => project.id === id);
    if (index < 0) return err(notFound('Proyecto'));
    const project = { ...input, id };
    this.items[index] = project;
    return ok(project);
  }
  async archive(id: string): Promise<Result<void, DataError>> {
    const index = this.items.findIndex((project) => project.id === id);
    if (index >= 0) this.items.splice(index, 1);
    return ok(undefined);
  }
}

export class InMemoryReceiptStorage implements ReceiptStorage {
  readonly files = new Map<string, number>();
  async upload(transactionId: string, jpeg: Uint8Array): Promise<Result<string, DataError>> {
    const path = `household-1/${transactionId}.jpg`;
    this.files.set(path, jpeg.length);
    return ok(path);
  }
  async viewUrl(path: string): Promise<Result<string, DataError>> {
    return ok(`https://storage.test/${path}`);
  }
  async remove(path: string): Promise<Result<void, DataError>> {
    this.files.delete(path);
    return ok(undefined);
  }
}

export class InMemoryAccountLifecycle implements AccountLifecycle {
  deleted = false;
  async deleteMyAccount(): Promise<Result<void, DataError>> {
    this.deleted = true;
    return ok(undefined);
  }
}

export class InMemoryOfflineQueue implements OfflineQueue {
  readonly items: QueuedEntry[] = [];
  async list(): Promise<QueuedEntry[]> {
    return [...this.items];
  }
  async add(entry: QueuedEntry): Promise<void> {
    this.items.push(entry);
  }
  async remove(id: string): Promise<void> {
    const index = this.items.findIndex((item) => item.id === id);
    if (index >= 0) this.items.splice(index, 1);
  }
}

export class InMemoryCardImageStorage implements CardImageStorage {
  readonly files = new Map<string, number>();
  async upload(accountId: string, jpeg: Uint8Array): Promise<Result<string, DataError>> {
    const path = `household-1/${accountId}.jpg`;
    this.files.set(path, jpeg.length);
    return ok(path);
  }
  async viewUrl(path: string): Promise<Result<string, DataError>> {
    return ok(`https://storage.test/cards/${path}`);
  }
  async remove(path: string): Promise<Result<void, DataError>> {
    this.files.delete(path);
    return ok(undefined);
  }
}

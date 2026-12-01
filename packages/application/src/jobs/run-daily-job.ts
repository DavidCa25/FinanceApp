import {
  type CalendarDate,
  computeNetWorth,
  type DailyTip,
  installmentStatus,
  Money,
  ok,
  type Result,
} from '@nido/domain';
import type { AdvisorData, StoredTip } from '../advisor/advisor';
import { tipForToday } from '../advisor/advisor-use-cases';
import {
  authenticateIngestToken,
  type IngestError,
  type IngestTokenPorts,
} from '../ingest/ingest-auth';
import { periodFor, schedulesFor } from '../planning/pay-period-service';
import type { Clock } from '../shared/clock';
import type { DataError } from '../shared/errors';
import type { PushDelivery, PushMessage, PushTarget } from './run-alerts-job';

const MILLISECONDS_PER_DAY = 86_400_000;
const CREDIT_LOOKBACK_DAYS = 60;
const TIP_URL = '/consejero';

/** Consejos y foto del patrimonio, leídos y escritos con la llave de servicio. */
export interface AdvisorServerPorts {
  readonly clock: Clock;
  readonly loadAdvisorData: (householdId: string) => Promise<Result<AdvisorData, DataError>>;
  readonly tipHistory: (userId: string) => Promise<Result<StoredTip[], DataError>>;
  readonly saveTip: (
    userId: string,
    householdId: string,
    date: CalendarDate,
    tip: DailyTip,
  ) => Promise<Result<StoredTip, DataError>>;
}

export interface DailyJobPorts extends AdvisorServerPorts {
  readonly listHouseholdIds: () => Promise<Result<string[], DataError>>;
  readonly pushTargets: (householdId: string) => Promise<Result<PushTarget[], DataError>>;
  readonly sendPush: (target: PushTarget, message: PushMessage) => Promise<PushDelivery>;
  readonly removePushTarget: (id: string) => Promise<void>;
  readonly markTipPushed: (tipId: string) => Promise<void>;
  readonly saveNetWorthSnapshot: (
    householdId: string,
    month: CalendarDate,
    assets: Money,
    liabilities: Money,
  ) => Promise<Result<void, DataError>>;
}

/** Patrimonio del hogar con lo que ve el backend (todas las cuentas). */
export const netWorthOf = (data: AdvisorData, today: CalendarDate, now: Date) => {
  const since = now.getTime() - CREDIT_LOOKBACK_DAYS * MILLISECONDS_PER_DAY;
  const creditDebt = data.accounts
    .filter((account) => account.kind === 'credit')
    .map((account) =>
      data.transactions
        .filter(
          (transaction) =>
            transaction.accountId === account.id && transaction.occurredAt.getTime() >= since,
        )
        .reduce(
          (sum, transaction) =>
            transaction.kind === 'refund'
              ? sum.subtract(transaction.amount)
              : sum.add(transaction.amount),
          Money.zero(),
        ),
    );
  return computeNetWorth({
    cash: data.accounts
      .filter((account) => account.kind !== 'credit')
      .map((account) => account.currentBalance ?? Money.zero()),
    investments: [data.investedTotal],
    loansNet: data.loansNet,
    creditDebt,
    installmentsRemaining: data.installments
      .map((plan) => installmentStatus(plan, today).remaining)
      .reduce((sum, amount) => sum.add(amount), Money.zero()),
  });
};

/** El consejo de hoy de una persona: lo elige y lo guarda si aún no existe. */
export const ensureTodayTip = async (
  ports: AdvisorServerPorts,
  data: AdvisorData,
  userId: string,
): Promise<Result<StoredTip, DataError>> => {
  const history = await ports.tipHistory(userId);
  if (!history.ok) return history;
  const today = ports.clock.today();
  const choice = tipForToday(data, userId, today, history.value);
  return choice.kind === 'stored'
    ? ok(choice.tip)
    : ports.saveTip(userId, data.householdId, today, choice.tip);
};

export interface DailyJobReport {
  readonly households: number;
  readonly tips: number;
  readonly pushesSent: number;
}

/** Tarea diaria (8:00): consejo del día para cada persona, aviso push y foto del patrimonio. */
export class RunDailyJob {
  constructor(private readonly ports: DailyJobPorts) {}

  async execute(): Promise<Result<DailyJobReport, DataError>> {
    const households = await this.ports.listHouseholdIds();
    if (!households.ok) return households;
    const today = this.ports.clock.today();
    let tips = 0;
    let pushesSent = 0;
    for (const householdId of households.value) {
      const data = await this.ports.loadAdvisorData(householdId);
      if (!data.ok) return data;
      const targets = await this.ports.pushTargets(householdId);
      for (const userId of data.value.memberIds) {
        const tip = await ensureTodayTip(this.ports, data.value, userId);
        if (!tip.ok) return tip;
        tips += 1;
        pushesSent += await this.pushTip(
          tip.value,
          targets.ok ? targets.value.filter((target) => target.userId === userId) : [],
        );
      }
      const worth = netWorthOf(data.value, today, this.ports.clock.now());
      const saved = await this.ports.saveNetWorthSnapshot(
        householdId,
        today.addDays(1 - today.day),
        worth.assets,
        worth.liabilities,
      );
      if (!saved.ok) return saved;
    }
    return ok({ households: households.value.length, tips, pushesSent });
  }

  private async pushTip(tip: StoredTip, targets: readonly PushTarget[]): Promise<number> {
    let sent = 0;
    for (const target of targets) {
      const delivery = await this.ports.sendPush(target, {
        title: `💡 ${tip.title}`,
        body: tip.action,
        url: TIP_URL,
        tag: `tip:${tip.id}`,
      });
      if (delivery === 'sent') sent += 1;
      if (delivery === 'gone') await this.ports.removePushTarget(target.id);
    }
    if (sent > 0) await this.ports.markTipPushed(tip.id);
    return sent;
  }
}

// ----------------------------------------------------------------- Widget

export interface WidgetSummary {
  readonly available: Money;
  readonly daysLeft: number;
  readonly dailyAllowance: Money;
  readonly tip: { readonly title: string; readonly action: string };
}

export interface WidgetPorts extends AdvisorServerPorts, IngestTokenPorts {}

/** Lo que muestra el widget de la pantalla de inicio: disponible de hoy y el consejo del día. */
export class GetWidgetSummary {
  constructor(private readonly ports: WidgetPorts) {}

  async execute(token: string): Promise<Result<WidgetSummary, IngestError>> {
    const owner = await authenticateIngestToken(this.ports, token);
    if (!owner.ok) return owner;
    const data = await this.ports.loadAdvisorData(owner.value.householdId);
    if (!data.ok) return data;
    const tip = await ensureTodayTip(this.ports, data.value, owner.value.userId);
    if (!tip.ok) return tip;

    const today = this.ports.clock.today();
    const period = periodFor(schedulesFor(data.value.schedules, owner.value.userId), today);
    const income = data.value.incomes
      .filter((item) => item.kind === 'fixed')
      .reduce((sum, item) => sum.add(item.amount), Money.zero());
    const start = period.range.start.toISO();
    const end = period.range.end.toISO();
    const spent = data.value.transactions
      .filter((transaction) => {
        const day = transaction.occurredAt.toISOString().slice(0, 10);
        return day >= start && day <= end;
      })
      .reduce(
        (sum, transaction) =>
          transaction.kind === 'expense'
            ? sum.add(transaction.amount)
            : transaction.kind === 'refund'
              ? sum.subtract(transaction.amount)
              : sum,
        Money.zero(),
      );
    const available = income.subtract(spent);
    const daysLeft = Math.max(1, today.daysUntil(period.range.end) + 1);
    return ok({
      available,
      daysLeft,
      dailyAllowance: available.isNegative() ? Money.zero() : available.multiply(1 / daysLeft),
      tip: { title: tip.value.title, action: tip.value.action },
    });
  }
}

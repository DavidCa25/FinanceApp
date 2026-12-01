import type { BudgetConcept, CalendarDate, Money, PayScheduleRecord, Result } from '@nido/domain';
import type { DataError } from '../shared/errors';

export interface MemberPaySchedule {
  readonly id: string;
  readonly userId: string;
  readonly record: PayScheduleRecord;
}

export interface PayScheduleRepository {
  listHousehold(): Promise<Result<MemberPaySchedule[], DataError>>;
  /** Cierra el calendario vigente del usuario el día anterior y abre el nuevo. */
  replaceMine(
    record: PayScheduleRecord,
    closePreviousOn: CalendarDate,
  ): Promise<Result<void, DataError>>;
}

export type IncomeKind = 'fixed' | 'variable';

export interface Income {
  readonly id: string;
  readonly userId: string;
  readonly name: string;
  /** Lo que llega en cada día de pago. */
  readonly amount: Money;
  readonly kind: IncomeKind;
}

export type IncomeInput = Omit<Income, 'id' | 'userId'>;

export interface IncomeRepository {
  listHousehold(): Promise<Result<Income[], DataError>>;
  save(input: IncomeInput, id?: string): Promise<Result<Income, DataError>>;
  remove(id: string): Promise<Result<void, DataError>>;
}

export interface BudgetRepository {
  getAllocations(): Promise<Result<Partial<Record<BudgetConcept, Money>>, DataError>>;
  saveAllocations(
    allocations: Partial<Record<BudgetConcept, Money>>,
  ): Promise<Result<void, DataError>>;
}

export interface GoalMilestoneData {
  readonly id: string;
  readonly label: string;
  readonly amount: Money;
  readonly dueDate: CalendarDate;
}

/** Un aporte a la meta: quién lo hizo y cuándo; se puede quitar si se capturó mal. */
export interface GoalContribution {
  readonly id: string;
  readonly amount: Money;
  readonly on: CalendarDate;
  readonly createdBy: string;
}

export interface Goal {
  readonly id: string;
  readonly createdBy: string;
  readonly name: string;
  readonly target: Money;
  readonly saved: Money;
  readonly dueDate: CalendarDate;
  readonly scope: 'personal' | 'shared';
  readonly project: string | null;
  readonly milestones: readonly GoalMilestoneData[];
  /** Historial de aportes, del más reciente al más antiguo. */
  readonly contributions: readonly GoalContribution[];
}

export interface GoalInput {
  readonly name: string;
  readonly target: Money;
  readonly saved: Money;
  readonly dueDate: CalendarDate;
  readonly scope: 'personal' | 'shared';
  readonly project: string | null;
  readonly milestones: ReadonlyArray<Omit<GoalMilestoneData, 'id'>>;
}

export interface GoalRepository {
  list(): Promise<Result<Goal[], DataError>>;
  findById(id: string): Promise<Result<Goal, DataError>>;
  create(input: GoalInput): Promise<Result<Goal, DataError>>;
  addContribution(
    goalId: string,
    amount: Money,
    on: CalendarDate,
  ): Promise<Result<void, DataError>>;
  /** Corrige la meta; los anticipos se reemplazan por los nuevos. Lo ahorrado no cambia. */
  update(id: string, input: GoalChanges): Promise<Result<Goal, DataError>>;
  removeContribution(contributionId: string): Promise<Result<void, DataError>>;
  archive(id: string): Promise<Result<void, DataError>>;
}

export type GoalChanges = Omit<GoalInput, 'saved'>;

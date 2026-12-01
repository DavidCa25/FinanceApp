import { err, Money, ok, type Result } from '@nido/domain';
import type { GoalRepository } from '../planning/planning';
import type { Clock } from '../shared/clock';
import { type DataError, validationError } from '../shared/errors';
import {
  spendingSign,
  type Transaction,
  type TransactionRepository,
} from '../transactions/transaction';
import type { Project, ProjectInput, ProjectRepository } from './projects';

const HISTORY_LIMIT = 2000;

const netSpent = (transactions: readonly Transaction[]): Money =>
  transactions.reduce(
    (sum, transaction) => sum.add(transaction.amount.multiply(spendingSign(transaction.kind))),
    Money.zero(),
  );

export interface ProjectSummary {
  readonly project: Project;
  readonly thisMonth: Money;
  readonly total: Money;
}

/** Proyectos con lo gastado este mes y en total. */
export class ListProjects {
  constructor(
    private readonly projects: ProjectRepository,
    private readonly transactions: TransactionRepository,
    private readonly clock: Clock,
  ) {}

  async execute(): Promise<Result<ProjectSummary[], DataError>> {
    const [projects, transactions] = await Promise.all([
      this.projects.list(),
      this.transactions.list({ status: 'confirmed', limit: HISTORY_LIMIT }),
    ]);
    if (!projects.ok) return projects;
    if (!transactions.ok) return transactions;
    const monthStart = this.clock.today().addDays(1 - this.clock.today().day);
    const since = new Date(`${monthStart.toISO()}T00:00:00`);
    return ok(
      projects.value.map((project) => {
        const mine = transactions.value.filter(
          (transaction) => transaction.projectId === project.id,
        );
        return {
          project,
          thisMonth: netSpent(mine.filter((transaction) => transaction.occurredAt >= since)),
          total: netSpent(mine),
        };
      }),
    );
  }
}

export interface ProjectDetail {
  readonly project: Project;
  readonly total: Money;
  readonly movements: readonly Transaction[];
  readonly goals: ReadonlyArray<{
    readonly id: string;
    readonly name: string;
    readonly progress: number;
  }>;
}

/** Un proyecto: sus gastos y las metas que tienen su nombre. */
export class GetProjectDetail {
  constructor(
    private readonly projects: ProjectRepository,
    private readonly transactions: TransactionRepository,
    private readonly goals: GoalRepository,
  ) {}

  async execute(id: string): Promise<Result<ProjectDetail, DataError>> {
    const [projects, movements, goals] = await Promise.all([
      this.projects.list(),
      this.transactions.list({ status: 'confirmed', projectId: id, limit: HISTORY_LIMIT }),
      this.goals.list(),
    ]);
    if (!projects.ok) return projects;
    if (!movements.ok) return movements;
    if (!goals.ok) return goals;
    const project = projects.value.find((candidate) => candidate.id === id);
    if (!project) return err(validationError('Ese proyecto ya no existe.'));
    const name = project.name.toLowerCase();
    return ok({
      project,
      total: netSpent(movements.value),
      movements: movements.value,
      goals: goals.value
        .filter((goal) => goal.project?.toLowerCase() === name)
        .map((goal) => ({
          id: goal.id,
          name: goal.name,
          progress: goal.target.cents > 0 ? goal.saved.cents / goal.target.cents : 0,
        })),
    });
  }
}

export class CreateProject {
  constructor(private readonly projects: ProjectRepository) {}

  execute(input: ProjectInput): Promise<Result<Project, DataError>> {
    if (!input.name.trim())
      return Promise.resolve(err(validationError('Ponle nombre al proyecto.')));
    return this.projects.create({ ...input, name: input.name.trim() });
  }
}

/** Renombra un proyecto o cambia su emoji. */
export class UpdateProject {
  constructor(private readonly projects: ProjectRepository) {}

  execute(id: string, input: ProjectInput): Promise<Result<Project, DataError>> {
    if (!input.name.trim())
      return Promise.resolve(err(validationError('Ponle nombre al proyecto.')));
    return this.projects.update(id, { ...input, name: input.name.trim() });
  }
}

export class ArchiveProject {
  constructor(private readonly projects: ProjectRepository) {}
  execute(id: string) {
    return this.projects.archive(id);
  }
}

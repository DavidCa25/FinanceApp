import type { Result } from '@nido/domain';
import type { DataError } from '../shared/errors';

/** Proyecto o persona con gastos propios: «Wybix», «Juliette», «Boda de Ana». */
export interface Project {
  readonly id: string;
  readonly name: string;
  readonly emoji: string | null;
  readonly visibility: 'shared' | 'private';
}

export type ProjectInput = Omit<Project, 'id'>;

export interface ProjectRepository {
  list(): Promise<Result<Project[], DataError>>;
  create(input: ProjectInput): Promise<Result<Project, DataError>>;
  update(id: string, input: ProjectInput): Promise<Result<Project, DataError>>;
  archive(id: string): Promise<Result<void, DataError>>;
}

import type { Result } from '@nido/domain';
import type { DataError } from '../shared/errors';

/** Token con el que un Atajo de iPhone manda datos a Nido (uno por dispositivo). */
export interface IngestToken {
  readonly id: string;
  readonly name: string;
  readonly createdAt: Date;
  readonly lastUsedAt: Date | null;
  readonly revoked: boolean;
}

export interface IngestTokenRepository {
  list(): Promise<Result<IngestToken[], DataError>>;
  /** Devuelve el token en texto claro: solo se puede ver una vez. */
  create(name: string): Promise<Result<string, DataError>>;
  revoke(id: string): Promise<Result<void, DataError>>;
}

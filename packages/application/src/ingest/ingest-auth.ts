import { domainError, err, ok, type Result } from '@nido/domain';
import type { Clock } from '../shared/clock';
import type { DataError } from '../shared/errors';
import type { IngestError, TokenOwner } from './ingest-apple-pay';

/** Lo necesario para validar el token de un atajo. */
export interface IngestTokenPorts {
  readonly hashToken: (token: string) => Promise<string>;
  readonly findTokenOwner: (tokenHash: string) => Promise<Result<TokenOwner | null, DataError>>;
  readonly markTokenUsed: (tokenId: string, at: Date) => Promise<void>;
  readonly clock: Clock;
}

/** Valida el token del atajo y devuelve de quién es. Lo comparten todas las rutas de ingesta. */
export const authenticateIngestToken = async (
  ports: IngestTokenPorts,
  token: string,
): Promise<Result<TokenOwner, IngestError>> => {
  const owner = await ports.findTokenOwner(await ports.hashToken(token));
  if (!owner.ok) return owner;
  if (!owner.value) return err(domainError('INVALID_TOKEN', 'El atajo no está autorizado.'));
  await ports.markTokenUsed(owner.value.tokenId, ports.clock.now());
  return ok(owner.value);
};

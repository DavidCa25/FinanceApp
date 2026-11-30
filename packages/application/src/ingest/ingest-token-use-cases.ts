import { err, type Result } from '@nido/domain';
import { type DataError, validationError } from '../shared/errors';
import type { IngestToken, IngestTokenRepository } from './ingest-token';

const MAX_NAME_LENGTH = 40;

export class ListIngestTokens {
  constructor(private readonly tokens: IngestTokenRepository) {}

  execute(): Promise<Result<IngestToken[], DataError>> {
    return this.tokens.list();
  }
}

export class CreateIngestToken {
  constructor(private readonly tokens: IngestTokenRepository) {}

  async execute(deviceName: string): Promise<Result<string, DataError>> {
    const name = deviceName.trim();
    if (name.length === 0 || name.length > MAX_NAME_LENGTH)
      return err(validationError('Ponle nombre al dispositivo.'));
    return this.tokens.create(name);
  }
}

export class RevokeIngestToken {
  constructor(private readonly tokens: IngestTokenRepository) {}

  execute(id: string): Promise<Result<void, DataError>> {
    return this.tokens.revoke(id);
  }
}

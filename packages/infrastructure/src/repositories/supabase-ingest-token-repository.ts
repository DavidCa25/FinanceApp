import type { DataError, IngestToken, IngestTokenRepository } from '@nido/application';
import { err, ok, type Result } from '@nido/domain';
import { type SupabaseContext, toDataError } from './supabase-context';

export class SupabaseIngestTokenRepository implements IngestTokenRepository {
  constructor(private readonly context: SupabaseContext) {}

  async list(): Promise<Result<IngestToken[], DataError>> {
    const { data, error } = await this.context.client
      .from('ingest_tokens')
      .select('id, name, created_at, last_used_at, revoked_at')
      .order('created_at', { ascending: false });
    if (error) return err(toDataError(error));
    return ok(
      data.map((row) => ({
        id: row.id,
        name: row.name,
        createdAt: new Date(row.created_at),
        lastUsedAt: row.last_used_at ? new Date(row.last_used_at) : null,
        revoked: row.revoked_at !== null,
      })),
    );
  }

  async create(name: string): Promise<Result<string, DataError>> {
    const { data, error } = await this.context.client.rpc('create_ingest_token', { p_name: name });
    return error ? err(toDataError(error)) : ok(data as string);
  }

  async revoke(id: string): Promise<Result<void, DataError>> {
    const { error } = await this.context.client
      .from('ingest_tokens')
      .update({ revoked_at: new Date().toISOString() })
      .eq('id', id);
    return error ? err(toDataError(error)) : ok(undefined);
  }
}

import type {
  AccountLifecycle,
  CardImageStorage,
  DataError,
  Project,
  ProjectInput,
  ProjectRepository,
  ReceiptStorage,
} from '@nido/application';
import { err, ok, type Result } from '@nido/domain';
import { type SupabaseContext, toDataError } from './supabase-context';

const PROJECT_COLUMNS = 'id, name, emoji, visibility';
const RECEIPTS_BUCKET = 'receipts';
const CARDS_BUCKET = 'cards';
/** Las ligas para ver un ticket duran una hora. */
const RECEIPT_URL_SECONDS = 3600;

export class SupabaseProjectRepository implements ProjectRepository {
  constructor(private readonly context: SupabaseContext) {}

  async list(): Promise<Result<Project[], DataError>> {
    const { data, error } = await this.context.client
      .from('projects')
      .select(PROJECT_COLUMNS)
      .is('archived_at', null)
      .order('name');
    if (error) return err(toDataError(error));
    return ok(data as Project[]);
  }

  async create(input: ProjectInput): Promise<Result<Project, DataError>> {
    const householdId = await this.context.householdId();
    if (!householdId.ok) return householdId;
    const { data, error } = await this.context.client
      .from('projects')
      .insert({ household_id: householdId.value, ...input })
      .select(PROJECT_COLUMNS)
      .single();
    if (error) return err(toDataError(error));
    return ok(data as Project);
  }

  async update(id: string, input: ProjectInput): Promise<Result<Project, DataError>> {
    const { data, error } = await this.context.client
      .from('projects')
      .update(input)
      .eq('id', id)
      .select(PROJECT_COLUMNS)
      .single();
    if (error) return err(toDataError(error));
    return ok(data as Project);
  }

  async archive(id: string): Promise<Result<void, DataError>> {
    const { error } = await this.context.client
      .from('projects')
      .update({ archived_at: new Date().toISOString() })
      .eq('id', id);
    return error ? err(toDataError(error)) : ok(undefined);
  }
}

/** Fotos de tickets en el bucket privado `receipts/<hogar>/<movimiento>.jpg`. */
export class SupabaseReceiptStorage implements ReceiptStorage {
  constructor(private readonly context: SupabaseContext) {}

  async upload(transactionId: string, jpeg: Uint8Array): Promise<Result<string, DataError>> {
    const householdId = await this.context.householdId();
    if (!householdId.ok) return householdId;
    const path = `${householdId.value}/${transactionId}.jpg`;
    const { error } = await this.context.client.storage
      .from(RECEIPTS_BUCKET)
      .upload(path, jpeg, { contentType: 'image/jpeg', upsert: true });
    return error ? err(toDataError(error)) : ok(path);
  }

  async viewUrl(path: string): Promise<Result<string, DataError>> {
    const { data, error } = await this.context.client.storage
      .from(RECEIPTS_BUCKET)
      .createSignedUrl(path, RECEIPT_URL_SECONDS);
    return error ? err(toDataError(error)) : ok(data.signedUrl);
  }

  async remove(path: string): Promise<Result<void, DataError>> {
    const { error } = await this.context.client.storage.from(RECEIPTS_BUCKET).remove([path]);
    return error ? err(toDataError(error)) : ok(undefined);
  }
}

/** Fotos del frente de las tarjetas en el bucket privado `cards/<hogar>/<cuenta>.jpg`. */
export class SupabaseCardImageStorage implements CardImageStorage {
  constructor(private readonly context: SupabaseContext) {}

  async upload(accountId: string, jpeg: Uint8Array): Promise<Result<string, DataError>> {
    const householdId = await this.context.householdId();
    if (!householdId.ok) return householdId;
    const path = `${householdId.value}/${accountId}.jpg`;
    const { error } = await this.context.client.storage
      .from(CARDS_BUCKET)
      .upload(path, jpeg, { contentType: 'image/jpeg', upsert: true });
    return error ? err(toDataError(error)) : ok(path);
  }

  async viewUrl(path: string): Promise<Result<string, DataError>> {
    const { data, error } = await this.context.client.storage
      .from(CARDS_BUCKET)
      .createSignedUrl(path, RECEIPT_URL_SECONDS);
    return error ? err(toDataError(error)) : ok(data.signedUrl);
  }

  async remove(path: string): Promise<Result<void, DataError>> {
    const { error } = await this.context.client.storage.from(CARDS_BUCKET).remove([path]);
    return error ? err(toDataError(error)) : ok(undefined);
  }
}

export class SupabaseAccountLifecycle implements AccountLifecycle {
  constructor(private readonly context: SupabaseContext) {}

  async deleteMyAccount(): Promise<Result<void, DataError>> {
    const { error } = await this.context.client.rpc('delete_my_account');
    if (error) return err(toDataError(error));
    // La sesión ya no vale: se cierra en este dispositivo.
    await this.context.client.auth.signOut({ scope: 'local' });
    this.context.forgetHousehold();
    return ok(undefined);
  }
}

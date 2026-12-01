import type {
  CaptureRepository,
  DataError,
  LearnedTemplate,
  NewLearnedTemplate,
  TextChannel,
  UnrecognizedEvent,
} from '@nido/application';
import {
  type CategoryId,
  err,
  isCategoryId,
  type LearnedCategory,
  ok,
  type Result,
} from '@nido/domain';
import { type SupabaseContext, toDataError } from './supabase-context';

const UNRECOGNIZED_LIMIT = 50;

interface RawEventRow {
  id: string;
  channel: TextChannel;
  source: string | null;
  message: string | null;
  received_at: string;
}

interface TemplateRow {
  id: string;
  channel: LearnedTemplate['channel'];
  source: string | null;
  pattern: string;
  example: string;
}

const TEMPLATE_COLUMNS = 'id, channel, source, pattern, example';

export class SupabaseCaptureRepository implements CaptureRepository {
  constructor(private readonly context: SupabaseContext) {}

  async listUnrecognized(): Promise<Result<UnrecognizedEvent[], DataError>> {
    const { data, error } = await this.context.client
      .from('raw_events')
      .select('id, channel, source, message, received_at')
      .eq('status', 'unrecognized')
      .order('received_at', { ascending: false })
      .limit(UNRECOGNIZED_LIMIT);
    if (error) return err(toDataError(error));
    return ok(
      (data as RawEventRow[]).map((row) => ({
        id: row.id,
        channel: row.channel,
        source: row.source,
        message: row.message ?? '',
        receivedAt: new Date(row.received_at),
      })),
    );
  }

  async markEvent(
    id: string,
    status: 'processed' | 'ignored',
    transactionId: string | null,
  ): Promise<Result<void, DataError>> {
    const { error } = await this.context.client
      .from('raw_events')
      .update({ status, transaction_id: transactionId })
      .eq('id', id);
    return error ? err(toDataError(error)) : ok(undefined);
  }

  async saveTemplate(template: NewLearnedTemplate): Promise<Result<LearnedTemplate, DataError>> {
    const householdId = await this.context.householdId();
    if (!householdId.ok) return householdId;
    const { data, error } = await this.context.client
      .from('message_templates')
      .insert({ household_id: householdId.value, ...template })
      .select(TEMPLATE_COLUMNS)
      .single();
    if (error) return err(toDataError(error));
    return ok(data as TemplateRow);
  }

  async listTemplates(): Promise<Result<LearnedTemplate[], DataError>> {
    const { data, error } = await this.context.client
      .from('message_templates')
      .select(TEMPLATE_COLUMNS)
      .order('created_at', { ascending: false });
    if (error) return err(toDataError(error));
    return ok(data as TemplateRow[]);
  }

  async deleteTemplate(id: string): Promise<Result<void, DataError>> {
    const { error } = await this.context.client.from('message_templates').delete().eq('id', id);
    return error ? err(toDataError(error)) : ok(undefined);
  }

  async learnCategory(
    merchantKey: string,
    categoryId: CategoryId,
  ): Promise<Result<void, DataError>> {
    const householdId = await this.context.householdId();
    if (!householdId.ok) return householdId;
    const { error } = await this.context.client.from('category_rules').upsert({
      household_id: householdId.value,
      merchant_key: merchantKey,
      category_id: categoryId,
      updated_at: new Date().toISOString(),
    });
    return error ? err(toDataError(error)) : ok(undefined);
  }

  async listLearnedCategories(): Promise<Result<LearnedCategory[], DataError>> {
    const { data, error } = await this.context.client
      .from('category_rules')
      .select('merchant_key, category_id');
    if (error) return err(toDataError(error));
    return ok(
      (data as Array<{ merchant_key: string; category_id: string }>).flatMap((row) =>
        isCategoryId(row.category_id)
          ? [{ merchantKey: row.merchant_key, categoryId: row.category_id }]
          : [],
      ),
    );
  }
}

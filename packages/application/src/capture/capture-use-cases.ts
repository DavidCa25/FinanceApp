import {
  CAPTURE_CHANNELS,
  type CaptureChannel,
  categorizeWithLearned,
  err,
  learnTemplate,
  type MessageTemplate,
  merchantKey,
  ok,
  type ParsedCharge,
  parseBankMessage,
  type Result,
  type TemplateMarks,
  templateFromLearned,
} from '@nido/domain';
import { type DataError, validationError } from '../shared/errors';
import type { TransactionChanges, TransactionRepository } from '../transactions/transaction';
import type { CaptureRepository, UnrecognizedEvent } from './capture';

export class ListUnrecognizedEvents {
  constructor(private readonly capture: CaptureRepository) {}

  execute(): Promise<Result<UnrecognizedEvent[], DataError>> {
    return this.capture.listUnrecognized();
  }
}

export class DiscardUnrecognizedEvent {
  constructor(private readonly capture: CaptureRepository) {}

  execute(id: string): Promise<Result<void, DataError>> {
    return this.capture.markEvent(id, 'ignored', null);
  }
}

export interface TeachFormatResult {
  /** Cuántos avisos (este y otros parecidos que esperaban) ya pasaron a la bandeja. */
  readonly recovered: number;
}

const isMessageChannel = (channel: string): channel is CaptureChannel =>
  (CAPTURE_CHANNELS as readonly string[]).includes(channel);

/**
 * «Enseñar este formato»: con lo que el usuario marca en un aviso, el sistema aprende la plantilla,
 * la guarda para todo el hogar y rescata este aviso y los demás del mismo tipo que esperaban.
 */
export class TeachMessageFormat {
  constructor(
    private readonly capture: CaptureRepository,
    private readonly transactions: TransactionRepository,
  ) {}

  async execute(
    event: UnrecognizedEvent,
    marks: TemplateMarks,
  ): Promise<Result<TeachFormatResult, DataError>> {
    if (!isMessageChannel(event.channel)) {
      return err(validationError('Este tipo de aviso no se puede enseñar todavía.'));
    }
    const spec = learnTemplate(event.message, marks);
    if (!spec.ok) return err(validationError(spec.error.message));
    const saved = await this.capture.saveTemplate({
      channel: event.channel,
      source: event.source,
      pattern: spec.value.pattern,
      example: spec.value.example,
    });
    if (!saved.ok) return saved;
    const template = templateFromLearned({
      id: saved.value.id,
      bankId: event.source,
      channel: event.channel,
      pattern: saved.value.pattern,
    });
    if (!template) return err(validationError('No pudimos aprender este formato.'));

    const waiting = await this.capture.listUnrecognized();
    if (!waiting.ok) return waiting;
    const learned = await this.capture.listLearnedCategories();
    if (!learned.ok) return learned;

    let recovered = 0;
    for (const candidate of waiting.value) {
      const parsed = this.parseWith(template, candidate);
      if (!parsed) continue;
      const created = await this.transactions.create({
        kind:
          parsed.kind === 'refund' ? 'refund' : parsed.kind === 'transfer' ? 'transfer' : 'expense',
        amount: parsed.amount,
        occurredAt: candidate.receivedAt,
        merchant: parsed.merchant,
        categoryId:
          parsed.kind === 'charge' ? categorizeWithLearned(parsed.merchant, learned.value) : null,
        accountId: null,
        note: null,
        status: 'pending',
        split: 'personal',
        visibility: 'shared',
        source: candidate.channel,
      });
      if (!created.ok) return created;
      const marked = await this.capture.markEvent(candidate.id, 'processed', created.value.id);
      if (!marked.ok) return marked;
      recovered += 1;
    }
    return ok({ recovered });
  }

  private parseWith(template: MessageTemplate, event: UnrecognizedEvent): ParsedCharge | null {
    if (!isMessageChannel(event.channel)) return null;
    const parsed = parseBankMessage(event.message, event.channel, [template]);
    return parsed.ok ? parsed.value : null;
  }
}

/**
 * Aprende la categoría de un comercio cuando alguien la corrige: la próxima compra en ese
 * comercio llega ya bien categorizada.
 */
export class LearnCategoryFromCorrection {
  constructor(private readonly capture: CaptureRepository) {}

  async execute(merchant: string, changes: TransactionChanges): Promise<Result<void, DataError>> {
    const key = merchantKey(changes.merchant ?? merchant);
    if (!changes.categoryId || !key) return ok(undefined);
    return this.capture.learnCategory(key, changes.categoryId);
  }
}

export class ListLearnedTemplates {
  constructor(private readonly capture: CaptureRepository) {}
  execute() {
    return this.capture.listTemplates();
  }
}

export class ForgetLearnedTemplate {
  constructor(private readonly capture: CaptureRepository) {}
  execute(id: string) {
    return this.capture.deleteTemplate(id);
  }
}

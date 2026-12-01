import type { CaptureChannel, CategoryId, LearnedCategory, Result } from '@nido/domain';
import type { TextChannel } from '../ingest/capture-pipeline';
import type { DataError } from '../shared/errors';

/** Aviso que llegó y no entendimos; se muestra en la bandeja para enseñarle el formato. */
export interface UnrecognizedEvent {
  readonly id: string;
  readonly channel: TextChannel;
  readonly source: string | null;
  readonly message: string;
  readonly receivedAt: Date;
}

export interface NewLearnedTemplate {
  readonly channel: CaptureChannel;
  readonly source: string | null;
  readonly pattern: string;
  readonly example: string;
}

export interface LearnedTemplate extends NewLearnedTemplate {
  readonly id: string;
}

/** Datos de captura que maneja la app (con RLS): lo no reconocido y lo aprendido. */
export interface CaptureRepository {
  listUnrecognized(): Promise<Result<UnrecognizedEvent[], DataError>>;
  markEvent(
    id: string,
    status: 'processed' | 'ignored',
    transactionId: string | null,
  ): Promise<Result<void, DataError>>;
  saveTemplate(template: NewLearnedTemplate): Promise<Result<LearnedTemplate, DataError>>;
  listTemplates(): Promise<Result<LearnedTemplate[], DataError>>;
  deleteTemplate(id: string): Promise<Result<void, DataError>>;
  learnCategory(merchantKey: string, categoryId: CategoryId): Promise<Result<void, DataError>>;
  listLearnedCategories(): Promise<Result<LearnedCategory[], DataError>>;
}

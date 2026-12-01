import { type DomainError, domainError } from '../shared/domain-error';
import { err, ok, type Result } from '../shared/result';
import type { CaptureChannel, MessageTemplate } from './message-template';

/** Lo que el usuario marca en un aviso que no reconocimos. */
export interface TemplateMarks {
  readonly amount: string;
  readonly merchant?: string;
  readonly last4?: string;
}

/** Plantilla aprendida lista para guardarse (texto plano, sin objetos RegExp). */
export interface LearnedTemplateSpec {
  readonly pattern: string;
  readonly example: string;
}

export type LearnTemplateError = DomainError<'MARK_NOT_FOUND' | 'MARKS_OVERLAP'>;

type Field = 'amount' | 'merchant' | 'last4';

interface Mark {
  readonly field: Field;
  readonly start: number;
  readonly end: number;
}

const CAPTURE: Readonly<Record<Field, string>> = {
  amount: String.raw`(?<amount>[0-9][0-9.,]*)`,
  merchant: String.raw`(?<merchant>.+?)`,
  last4: String.raw`(?<last4>[0-9]{4})`,
};
const FIELD_LABEL: Readonly<Record<Field, string>> = {
  amount: 'el monto',
  merchant: 'el comercio',
  last4: 'la tarjeta',
};

const escapeLiteral = (text: string): string => text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

/**
 * Texto fijo del aviso convertido en patrón: los números cambian en cada aviso (fechas, horas,
 * folios) y los espacios pueden variar.
 */
const literalPattern = (text: string): string =>
  text
    .split(/(\d+)/)
    .map((part, index) => (index % 2 === 1 ? String.raw`\d+` : escapeLiteral(part)))
    .join('')
    .replace(/(?:\\ |\s)+/g, String.raw`\s*`);

/** El monto marcado puede incluir el signo de pesos; solo cuentan las cifras. */
const amountDigits = (amount: string): string => amount.replace(/^[^0-9]+|[^0-9]+$/g, '');

const locate = (
  text: string,
  field: Field,
  value: string | undefined,
): Result<Mark | null, LearnTemplateError> => {
  const wanted = (field === 'amount' ? amountDigits(value ?? '') : value)?.trim();
  if (!wanted) return ok(null);
  const start = text.indexOf(wanted);
  if (start < 0) {
    return err(domainError('MARK_NOT_FOUND', `No encontramos ${FIELD_LABEL[field]} en el aviso.`));
  }
  return ok({ field, start, end: start + wanted.length });
};

/**
 * Aprende el formato de un aviso a partir de un ejemplo marcado por el usuario. El patrón que
 * resulta reconoce los siguientes avisos del mismo banco aunque cambien monto, comercio y fecha.
 */
export const learnTemplate = (
  example: string,
  marks: TemplateMarks,
): Result<LearnedTemplateSpec, LearnTemplateError> => {
  const text = example.replace(/\s+/g, ' ').trim();
  const located: Mark[] = [];
  for (const field of ['amount', 'merchant', 'last4'] as const) {
    const mark = locate(text, field, marks[field]);
    if (!mark.ok) return mark;
    if (mark.value) located.push(mark.value);
  }
  located.sort((a, b) => a.start - b.start);
  for (let index = 1; index < located.length; index += 1) {
    const previous = located[index - 1];
    const current = located[index];
    if (previous && current && current.start < previous.end) {
      return err(domainError('MARKS_OVERLAP', 'Marcaste el mismo texto para dos datos.'));
    }
  }

  let cursor = 0;
  let pattern = '';
  for (const mark of located) {
    pattern += literalPattern(text.slice(cursor, mark.start)) + CAPTURE[mark.field];
    cursor = mark.end;
  }
  const rest = text.slice(cursor);
  const endsWithMerchant = located.at(-1)?.field === 'merchant' && !rest.trim();
  // Si el comercio es lo último del aviso, se lleva todo lo que queda.
  pattern = endsWithMerchant
    ? pattern.replace(/\(\?<merchant>\.\+\?\)$/, '(?<merchant>.+)')
    : pattern + literalPattern(rest);
  return ok({ pattern, example: text });
};

/** Convierte una plantilla aprendida guardada en una plantilla que el motor puede usar. */
export const templateFromLearned = (stored: {
  readonly id: string;
  readonly bankId: string | null;
  readonly channel: CaptureChannel;
  readonly pattern: string;
}): MessageTemplate | null => {
  try {
    const regex = new RegExp(stored.pattern, 'i');
    return {
      id: `learned:${stored.id}`,
      bankId: stored.bankId,
      channels: [stored.channel],
      detect: regex,
      extract: regex,
      kind: 'charge',
    };
  } catch {
    return null;
  }
};

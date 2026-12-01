import type { TemplateMarks } from '@nido/domain';

/** Datos que se marcan al enseñar un formato. */
export type TeachField = 'amount' | 'merchant' | 'last4';

/** Rango de palabras marcadas para un dato (inclusive). */
export interface WordRange {
  readonly start: number;
  readonly end: number;
}

export type TeachSelection = Readonly<Partial<Record<TeachField, WordRange>>>;

/** Palabras del aviso tal como se muestran para tocarlas. */
export const wordsOf = (message: string): string[] =>
  message.replace(/\s+/g, ' ').trim().split(' ');

/**
 * Tocar una palabra: si está junto a lo ya marcado para ese dato, lo extiende (comercios de varias
 * palabras); si ya estaba marcada, la quita; si no, empieza una marca nueva.
 */
export const toggleWord = (
  selection: TeachSelection,
  field: TeachField,
  index: number,
): TeachSelection => {
  const current = selection[field];
  const withoutOthers = Object.fromEntries(
    Object.entries(selection).filter(
      ([key, range]) => key === field || !range || index < range.start || index > range.end,
    ),
  ) as TeachSelection;
  if (!current) return { ...withoutOthers, [field]: { start: index, end: index } };
  if (index === current.start - 1)
    return { ...withoutOthers, [field]: { start: index, end: current.end } };
  if (index === current.end + 1)
    return { ...withoutOthers, [field]: { start: current.start, end: index } };
  if (index === current.start && current.start === current.end) {
    const { [field]: _removed, ...rest } = withoutOthers;
    return rest;
  }
  if (index === current.start)
    return { ...withoutOthers, [field]: { start: index + 1, end: current.end } };
  if (index === current.end)
    return { ...withoutOthers, [field]: { start: current.start, end: index - 1 } };
  return { ...withoutOthers, [field]: { start: index, end: index } };
};

export const fieldOfWord = (selection: TeachSelection, index: number): TeachField | null =>
  (Object.entries(selection).find(
    ([, range]) => range && index >= range.start && index <= range.end,
  )?.[0] as TeachField | undefined) ?? null;

const TRAILING_PUNCTUATION = /[.,;:!?)]+$/;
const LEADING_PUNCTUATION = /^[(¡¿"«]+/;
const LAST_FOUR_DIGITS = /(\d{4})\D*$/;

const textOf = (words: readonly string[], range: WordRange | undefined): string | undefined =>
  range ? words.slice(range.start, range.end + 1).join(' ') : undefined;

/** Convierte lo tocado en las marcas que necesita el aprendizaje de formatos. */
export const marksFrom = (
  words: readonly string[],
  selection: TeachSelection,
): TemplateMarks | null => {
  const amount = textOf(words, selection.amount)?.replace(TRAILING_PUNCTUATION, '');
  if (!amount) return null;
  const merchant = textOf(words, selection.merchant)
    ?.replace(LEADING_PUNCTUATION, '')
    .replace(TRAILING_PUNCTUATION, '');
  const last4 = LAST_FOUR_DIGITS.exec(textOf(words, selection.last4) ?? '')?.[1];
  return { amount, ...(merchant ? { merchant } : {}), ...(last4 ? { last4 } : {}) };
};

const TRIGRAM_SIZE = 3;

const normalize = (text: string): string =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const trigrams = (text: string): Set<string> => {
  const grams = new Set<string>();
  for (const word of normalize(text).split(' ')) {
    if (!word) continue;
    const padded = `  ${word} `;
    for (let index = 0; index + TRIGRAM_SIZE <= padded.length; index += 1) {
      grams.add(padded.slice(index, index + TRIGRAM_SIZE));
    }
  }
  return grams;
};

/** Parecido entre dos nombres de comercio (0 a 1), igual que `similarity()` de pg_trgm. */
export const textSimilarity = (left: string, right: string): number => {
  const a = trigrams(left);
  const b = trigrams(right);
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  for (const gram of a) if (b.has(gram)) shared += 1;
  return shared / (a.size + b.size - shared);
};

/** Clave estable de un comercio para agrupar («UBER *TRIP 1234» → «uber trip»). */
export const merchantKey = (merchant: string): string =>
  normalize(merchant)
    .split(' ')
    .filter((word) => word.length > 1 && !/^[0-9]+$/.test(word))
    .join(' ');

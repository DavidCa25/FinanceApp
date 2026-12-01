const MONTHS = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
] as const;
const MILLISECONDS_PER_DAY = 86_400_000;

const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

/** «6 dic» o «6 dic 2027» si no es del año en curso. */
export const formatShortDate = (date: Date, today: Date = new Date()): string => {
  const base = `${date.getDate()} ${MONTHS[date.getMonth()]}`;
  return date.getFullYear() === today.getFullYear() ? base : `${base} ${date.getFullYear()}`;
};

/** Etiqueta de día para agrupar movimientos: «Hoy», «Ayer» o la fecha. */
export const formatDayLabel = (date: Date, today: Date = new Date()): string => {
  const days = Math.round((startOfDay(today) - startOfDay(date)) / MILLISECONDS_PER_DAY);
  if (days === 0) return `Hoy · ${formatShortDate(date, today)}`;
  if (days === 1) return `Ayer · ${formatShortDate(date, today)}`;
  return formatShortDate(date, today);
};

export const formatTime = (date: Date): string =>
  `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;

/** Fecha ISO (AAAA-MM-DD) a «14 ago 2027». */
export const formatIsoDate = (iso: string): string => {
  const [year, month, day] = iso.split('-').map(Number);
  return `${day} ${MONTHS[(month ?? 1) - 1]} ${year}`;
};

const pad = (value: number) => String(value).padStart(2, '0');
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Fecha local como «2026-12-01» (lo que usa el campo de fecha). */
export const toIsoDateInput = (date: Date): string =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** Cambia el día de una fecha conservando su hora; nulo si el texto no es una fecha válida. */
export const withIsoDate = (original: Date, iso: string): Date | null => {
  const match = ISO_DATE.exec(iso);
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const next = new Date(original);
  next.setFullYear(year, month - 1, day);
  return next.getMonth() === month - 1 ? next : null;
};

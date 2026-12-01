/** Lo mínimo de una opción para decidir cómo se muestra (sin depender de React Native). */
interface OptionShape {
  readonly label: string;
  readonly icon?: string;
}

/** Un segmentado necesita al menos dos opciones; más de cuatro ya no caben en un iPhone. */
const MIN_SEGMENTS = 2;
const MAX_SEGMENTS = 4;
const MAX_SEGMENT_CHARACTERS = 30;

/** Pocas opciones cortas y sin ícono caben juntas en un segmentado; si no, desplegable. */
export const fitsInSegments = (options: readonly OptionShape[]): boolean =>
  options.length >= MIN_SEGMENTS &&
  options.length <= MAX_SEGMENTS &&
  !options.some((option) => option.icon) &&
  options.reduce((total, option) => total + option.label.length, 0) <= MAX_SEGMENT_CHARACTERS;

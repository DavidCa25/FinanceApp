/** Paleta base de Nido. Solo se usa para construir los temas; los componentes usan roles. */
export const palette = {
  ink: '#0F1115',
  inkSoft: '#16181D',
  inkRaised: '#1F232A',
  inkLine: '#262A31',
  sprout: '#C8F65A',
  sproutStrong: '#3D5A00',
  sproutTint: '#F1FBD9',
  alert: '#E8553A',
  alertSoft: '#FF8A70',
  alertStrong: '#9E2D16',
  alertTint: '#FDE7E2',
  white: '#FFFFFF',
  cloud: '#F2F3F5',
  mist: '#ECEEF1',
  line: '#E3E5E9',
  slate: '#5D6470',
  silver: '#AEB4BE',
} as const;

/** Colores por rol: cada tema decide qué valor ocupa cada rol. */
export interface ColorRoles {
  readonly background: string;
  readonly surface: string;
  readonly surfaceRaised: string;
  readonly border: string;
  readonly textPrimary: string;
  readonly textSecondary: string;
  readonly accent: string;
  readonly onAccent: string;
  readonly inverse: string;
  readonly onInverse: string;
  /** Tarjetas protagonistas (saldo, metas): oscuras en ambos temas. */
  readonly emphasis: string;
  readonly onEmphasis: string;
  readonly danger: string;
  readonly dangerSurface: string;
  readonly success: string;
  readonly successSurface: string;
  /** Texto sobre la opción elegida de un segmentado (lo ajusta el estilo visual). */
  readonly onSelected: string;
}

export const lightColors: ColorRoles = {
  background: palette.cloud,
  surface: palette.white,
  surfaceRaised: palette.mist,
  border: palette.line,
  textPrimary: palette.ink,
  textSecondary: palette.slate,
  accent: palette.sprout,
  onAccent: palette.ink,
  inverse: palette.ink,
  onInverse: palette.cloud,
  emphasis: palette.ink,
  onEmphasis: palette.cloud,
  danger: palette.alertStrong,
  dangerSurface: palette.alertTint,
  success: palette.sproutStrong,
  successSurface: palette.sproutTint,
  onSelected: palette.cloud,
};

export const darkColors: ColorRoles = {
  background: '#0B0C0F',
  surface: palette.inkSoft,
  surfaceRaised: palette.inkRaised,
  border: palette.inkLine,
  textPrimary: palette.cloud,
  textSecondary: palette.silver,
  accent: palette.sprout,
  onAccent: palette.ink,
  inverse: palette.cloud,
  onInverse: palette.ink,
  emphasis: palette.inkRaised,
  onEmphasis: palette.cloud,
  danger: palette.alertSoft,
  dangerSurface: 'rgba(255,138,112,0.12)',
  success: palette.sprout,
  successSurface: 'rgba(200,246,90,0.12)',
  onSelected: palette.ink,
};

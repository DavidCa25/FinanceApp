import { describe, expect, it } from 'vitest';
import { isVisualStyle, resolveScheme, themeFor, themes, VISUAL_STYLES } from './theme';

describe('tema', () => {
  it('sigue al sistema cuando la preferencia es "system"', () => {
    expect(resolveScheme('system', 'dark')).toBe('dark');
    expect(resolveScheme('system', null)).toBe('light');
  });

  it('respeta la preferencia fija del usuario', () => {
    expect(resolveScheme('light', 'dark')).toBe('light');
    expect(resolveScheme('dark', 'light')).toBe('dark');
  });

  it('ambos temas definen los mismos roles de color', () => {
    expect(Object.keys(themes.dark.colors).sort()).toEqual(Object.keys(themes.light.colors).sort());
  });
});

describe('estilo visual', () => {
  it('cada estilo tiene claro y oscuro con los mismos materiales', () => {
    for (const style of VISUAL_STYLES) {
      const light = themeFor(style, 'light');
      const dark = themeFor(style, 'dark');
      expect(Object.keys(light.materials).sort()).toEqual(Object.keys(dark.materials).sort());
      expect(light.style).toBe(style);
    }
  });

  it('cada estilo trae su propia distribución de los patrones de captura', () => {
    expect(themeFor('glass', 'dark').materials.layout).toEqual({
      header: 'titled',
      row: 'inline',
      amount: 'plain',
    });
    expect(themeFor('premium', 'light').materials.layout).toEqual({
      header: 'toolbar',
      row: 'stacked',
      amount: 'split',
    });
  });

  it('el cristal desenfoca el fondo y premium es opaco', () => {
    expect(themeFor('glass', 'dark').materials.blur).toBeGreaterThan(0);
    expect(themeFor('premium', 'dark').materials.blur).toBe(0);
  });

  it('el fondo de la pantalla lo pone el material', () => {
    expect(themeFor('glass', 'dark').colors.background).toBe(
      themeFor('glass', 'dark').materials.background,
    );
  });

  it('reconoce solo estilos válidos', () => {
    expect(isVisualStyle('glass')).toBe(true);
    expect(isVisualStyle('neon')).toBe(false);
    expect(isVisualStyle(null)).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import { resolveScheme, themes } from './theme';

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

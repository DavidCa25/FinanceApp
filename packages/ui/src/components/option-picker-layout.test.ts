import { describe, expect, it } from 'vitest';
import { fitsInSegments } from './option-picker-layout';

const option = (label: string) => ({ value: label, label });

describe('cómo se muestra una elección', () => {
  it('pocas opciones cortas van en un segmentado', () => {
    expect(fitsInSegments(['Gasto', 'Ingreso', 'Transferencia'].map(option))).toBe(true);
    expect(fitsInSegments(['Mío', 'Mitad', 'Proporcional'].map(option))).toBe(true);
  });

  it('muchas opciones o con ícono van en un desplegable', () => {
    const categories = ['Hogar', 'Servicios', 'Súper', 'Comida', 'Hormiga'].map(option);
    expect(fitsInSegments(categories)).toBe(false);
    expect(fitsInSegments([{ ...option('Súper'), icon: 'cart' }])).toBe(false);
  });

  it('una sola opción no es un segmentado', () => {
    expect(fitsInSegments([option('Sin cuenta')])).toBe(false);
  });

  it('opciones con textos largos tampoco caben', () => {
    expect(
      fitsInSegments(['Gastos médicos mayores', 'Colegiaturas', 'Donativos'].map(option)),
    ).toBe(false);
  });
});

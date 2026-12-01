import { describe, expect, it } from 'vitest';
import { parseChargeListing, parseReceiptText } from './listing-parser';

describe('parseChargeListing (captura de pantalla o estado de cuenta)', () => {
  it('lee varios movimientos con comercio arriba del monto', () => {
    const ocr = [
      'Movimientos',
      'Saldo disponible $12,450.00',
      'Hoy',
      'UBER *TRIP',
      '-$85.40',
      '17 oct',
      'SUPERAMA POLANCO',
      '-$1,184.50',
      'Devolución AMAZON MX',
      '+$299.00',
    ].join('\n');
    const charges = parseChargeListing(ocr, 2026);
    expect(charges.map((charge) => [charge.merchant, charge.amount.cents, charge.kind])).toEqual([
      ['UBER *TRIP', 8_540, 'charge'],
      ['SUPERAMA POLANCO', 118_450, 'charge'],
      ['Devolución AMAZON MX', 29_900, 'refund'],
    ]);
    expect(charges[1]?.occurredOn?.toISO()).toBe('2026-10-17');
  });

  it('lee renglones de estado de cuenta con fecha, comercio y monto juntos', () => {
    const statement = [
      'Fecha Concepto Importe',
      '03/11/2026 NETFLIX.COM $299.00',
      '05/11/2026 OXXO REFORMA 123 $45.00',
      'Total de cargos $344.00',
    ].join('\n');
    const charges = parseChargeListing(statement, 2026);
    expect(
      charges.map((charge) => [charge.occurredOn?.toISO(), charge.merchant, charge.amount.cents]),
    ).toEqual([
      ['2026-11-03', 'NETFLIX.COM', 29_900],
      ['2026-11-05', 'OXXO REFORMA 123', 4_500],
    ]);
  });
});

describe('parseReceiptText (ticket)', () => {
  it('toma el TOTAL y no el subtotal', () => {
    const receipt = [
      'FARMACIA SAN PABLO',
      'RFC FSP900101AAA',
      '01/12/2026 18:22',
      'PARACETAMOL 500MG   $45.00',
      'SUBTOTAL $77.59',
      'IVA $12.41',
      'TOTAL $90.00',
    ].join('\n');
    const summary = parseReceiptText(receipt, 2026);
    expect(summary?.merchant).toBe('FARMACIA SAN PABLO');
    expect(summary?.total.cents).toBe(9_000);
    expect(summary?.occurredOn?.toISO()).toBe('2026-12-01');
  });

  it('sin total no hay ticket', () => {
    expect(parseReceiptText('Gracias por su compra', 2026)).toBeNull();
  });
});

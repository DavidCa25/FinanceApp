import { CalendarDate } from '@nido/domain';
import { describe, expect, test } from 'vitest';
import { InMemoryLoanRepository, InMemorySettlementRepository, pesos } from '../testing/in-memory';
import { AddLoanPayment, RemoveLoanPayment, RemoveSettlement, SaveLoan } from './couple-use-cases';

describe('corregir préstamos y pagos entre ustedes', () => {
  test('corrige el monto prestado y deshace un abono equivocado', async () => {
    const loans = new InMemoryLoanRepository();
    const created = await new SaveLoan(loans).execute({
      counterparty: 'Primo',
      direction: 'lent',
      principal: pesos(3_000),
      dueDate: null,
      visibility: 'shared',
    });
    if (!created.ok) throw new Error('seed');
    await new SaveLoan(loans).execute(
      {
        counterparty: 'Primo Luis',
        direction: 'lent',
        principal: pesos(3_500),
        dueDate: null,
        visibility: 'shared',
      },
      created.value.id,
    );
    await new AddLoanPayment(loans).execute(created.value.id, pesos(35_000));
    const [wrong] = loans.items[0]?.payments ?? [];
    if (!wrong) throw new Error('sin abono');
    await new RemoveLoanPayment(loans).execute(wrong.id);
    expect(loans.items).toHaveLength(1);
    expect(loans.items[0]).toMatchObject({ counterparty: 'Primo Luis', payments: [] });
    expect(loans.items[0]?.principal.toPesos()).toBe(3_500);
  });

  test('borra un pago entre ustedes registrado por error', async () => {
    const settlements = new InMemorySettlementRepository();
    const recorded = await settlements.create({
      fromUser: 'a',
      toUser: 'b',
      amount: pesos(500),
      paidOn: CalendarDate.parse('2026-12-01'),
    });
    if (!recorded.ok) throw new Error('seed');
    await new RemoveSettlement(settlements).execute(recorded.value.id);
    expect(settlements.items).toHaveLength(0);
  });
});

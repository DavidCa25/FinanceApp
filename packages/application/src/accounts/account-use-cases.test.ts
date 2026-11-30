import { describe, expect, it } from 'vitest';
import { InMemoryAccountRepository, pesos } from '../testing/in-memory';
import { SaveAccount, validateAccount } from './account-use-cases';

const credit = {
  kind: 'credit' as const,
  name: 'Stori',
  creditLimit: pesos(12_000),
  statementDay: 12,
  paymentDueDay: 2,
  visibility: 'shared' as const,
};

describe('cuentas', () => {
  it('acepta una tarjeta de crédito completa', () => {
    expect(validateAccount(credit)).toBeNull();
  });

  it('rechaza datos de crédito en una cuenta de débito', () => {
    expect(validateAccount({ ...credit, kind: 'debit' })?.code).toBe('VALIDATION');
  });

  it('rechaza últimos dígitos inválidos y días fuera de rango', () => {
    expect(validateAccount({ ...credit, last4: '12a4' })).not.toBeNull();
    expect(validateAccount({ ...credit, statementDay: 32 })).not.toBeNull();
  });

  it('guarda con el nombre limpio', async () => {
    const repo = new InMemoryAccountRepository();
    await new SaveAccount(repo).execute({ ...credit, name: '  Stori  ' });
    expect(repo.items[0]?.name).toBe('Stori');
  });
});

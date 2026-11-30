import { err, type Result } from '@nido/domain';
import { type DataError, validationError } from '../shared/errors';
import type { Account, AccountInput, AccountRepository } from './account';

const MAX_NAME_LENGTH = 40;
const LAST4_PATTERN = /^[0-9]{4}$/;
const MIN_DAY = 1;
const MAX_DAY = 31;

const isValidDay = (day: number | undefined) =>
  day === undefined || (day >= MIN_DAY && day <= MAX_DAY);

/** Reglas de una cuenta válida; los datos de tarjeta de crédito solo aplican a crédito. */
export const validateAccount = (input: AccountInput): DataError | null => {
  const name = input.name.trim();
  if (name.length === 0 || name.length > MAX_NAME_LENGTH)
    return validationError('Ponle un nombre corto a la cuenta.');
  if (input.last4 !== undefined && !LAST4_PATTERN.test(input.last4)) {
    return validationError('Los últimos dígitos deben ser 4 números.');
  }
  if (!isValidDay(input.statementDay) || !isValidDay(input.paymentDueDay)) {
    return validationError('Los días de corte y pago van del 1 al 31.');
  }
  const hasCreditFields =
    input.creditLimit !== undefined ||
    input.statementDay !== undefined ||
    input.paymentDueDay !== undefined;
  if (input.kind !== 'credit' && hasCreditFields) {
    return validationError('Límite, corte y pago solo aplican a tarjetas de crédito.');
  }
  if (input.creditLimit !== undefined && input.creditLimit.cents <= 0) {
    return validationError('El límite de crédito debe ser mayor a cero.');
  }
  return null;
};

export class ListAccounts {
  constructor(private readonly accounts: AccountRepository) {}

  execute(): Promise<Result<Account[], DataError>> {
    return this.accounts.list();
  }
}

export class SaveAccount {
  constructor(private readonly accounts: AccountRepository) {}

  async execute(input: AccountInput, id?: string): Promise<Result<Account, DataError>> {
    const invalid = validateAccount(input);
    if (invalid) return err(invalid);
    const normalized = { ...input, name: input.name.trim() };
    return id ? this.accounts.update(id, normalized) : this.accounts.create(normalized);
  }
}

export class ArchiveAccount {
  constructor(private readonly accounts: AccountRepository) {}

  execute(id: string): Promise<Result<void, DataError>> {
    return this.accounts.archive(id);
  }
}

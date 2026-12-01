import { domainError, err, ok, type Result } from '@nido/domain';
import type { DataError } from '../shared/errors';
import { validationError } from '../shared/errors';
import type { Household, HouseholdError, HouseholdInvite, HouseholdRepository } from './household';

const INVITE_CODE_PATTERN = /^[A-HJ-NP-Z2-9]{6}$/;
const MAX_NAME_LENGTH = 60;

/** Normaliza lo que escribe la persona: «ab c2 3d» → «ABC23D». */
export const normalizeInviteCode = (input: string): string =>
  input.replace(/[\s-]/g, '').toUpperCase();

export class GetMyHousehold {
  constructor(private readonly households: HouseholdRepository) {}

  execute(): Promise<Result<Household | null, DataError>> {
    return this.households.findMine();
  }
}

export class CreateHousehold {
  constructor(private readonly households: HouseholdRepository) {}

  async execute(name: string): Promise<Result<string, HouseholdError>> {
    const trimmed = name.trim();
    if (trimmed.length === 0 || trimmed.length > MAX_NAME_LENGTH) {
      return err(validationError(`El nombre debe tener entre 1 y ${MAX_NAME_LENGTH} caracteres.`));
    }
    return this.households.create(trimmed);
  }
}

/** Cambia el nombre del hogar (lo ven los dos). */
export class RenameHousehold {
  constructor(private readonly households: HouseholdRepository) {}

  execute(name: string): Promise<Result<void, DataError>> {
    const trimmed = name.trim();
    if (trimmed.length === 0 || trimmed.length > MAX_NAME_LENGTH) {
      return Promise.resolve(
        err(validationError(`El nombre debe tener entre 1 y ${MAX_NAME_LENGTH} caracteres.`)),
      );
    }
    return this.households.rename(trimmed);
  }
}

export class CreateHouseholdInvite {
  constructor(private readonly households: HouseholdRepository) {}

  execute(): Promise<Result<HouseholdInvite, HouseholdError>> {
    return this.households.createInvite();
  }
}

/** Normaliza y valida el código antes de ir al servidor. */
const parseInviteCode = (rawCode: string): Result<string, HouseholdError> => {
  const code = normalizeInviteCode(rawCode);
  return INVITE_CODE_PATTERN.test(code)
    ? ok(code)
    : err(domainError('INVALID_INVITE', 'El código tiene 6 letras o números.'));
};

export class JoinHousehold {
  constructor(private readonly households: HouseholdRepository) {}

  async execute(rawCode: string): Promise<Result<string, HouseholdError>> {
    const code = parseInviteCode(rawCode);
    return code.ok ? this.households.join(code.value) : code;
  }
}

/**
 * Cada quien creó su hogar: quien está sola o solo en el suyo se une al de su pareja con todos
 * sus datos (lo privado sigue privado) y su hogar actual desaparece.
 */
export class MoveToPartnerHousehold {
  constructor(private readonly households: HouseholdRepository) {}

  async execute(rawCode: string): Promise<Result<string, HouseholdError>> {
    const code = parseInviteCode(rawCode);
    return code.ok ? this.households.moveToHousehold(code.value) : code;
  }
}

import { describe, expect, it } from 'vitest';
import { InMemoryHouseholdRepository } from '../testing/in-memory';
import {
  CreateHousehold,
  CreateHouseholdInvite,
  JoinHousehold,
  normalizeInviteCode,
} from './household-use-cases';

describe('hogar', () => {
  it('normaliza el código como lo escriba la persona', () => {
    expect(normalizeInviteCode(' ab c2-3d ')).toBe('ABC23D');
  });

  it('valida el formato del código antes de ir al servidor', async () => {
    const result = await new JoinHousehold(new InMemoryHouseholdRepository()).execute('123');
    expect(!result.ok && result.error.code).toBe('INVALID_INVITE');
  });

  it('crea el hogar, genera código y la pareja se une', async () => {
    const repo = new InMemoryHouseholdRepository();
    expect((await new CreateHousehold(repo).execute('  Casa  ')).ok).toBe(true);
    expect(repo.household?.name).toBe('Casa');
    const invite = await new CreateHouseholdInvite(repo).execute();
    if (!invite.ok) throw new Error(invite.error.message);
    const joined = await new JoinHousehold(repo).execute(invite.value.code.toLowerCase());
    expect(joined.ok).toBe(true);
  });

  it('no permite nombres vacíos', async () => {
    const result = await new CreateHousehold(new InMemoryHouseholdRepository()).execute('   ');
    expect(!result.ok && result.error.code).toBe('VALIDATION');
  });
});

import { describe, expect, it } from 'vitest';
import { InMemoryHouseholdRepository } from '../testing/in-memory';
import type { Household } from './household';
import {
  CreateHousehold,
  CreateHouseholdInvite,
  JoinHousehold,
  MoveToPartnerHousehold,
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

describe('unirme al hogar de mi pareja', () => {
  const partnerHousehold = (members: number): Household => ({
    id: 'household-pareja',
    name: 'Casa de Ana',
    defaultSplit: 'proportional',
    members: Array.from({ length: members }, (_, index) => ({
      userId: `pareja-${index}`,
      displayName: `Pareja ${index}`,
      role: index === 0 ? ('owner' as const) : ('member' as const),
    })),
  });

  const soloRepository = async (): Promise<InMemoryHouseholdRepository> => {
    const repo = new InMemoryHouseholdRepository();
    await new CreateHousehold(repo).execute('Mi casa');
    return repo;
  };

  it('valida el código antes de ir al servidor', async () => {
    const result = await new MoveToPartnerHousehold(await soloRepository()).execute('12');
    expect(!result.ok && result.error.code).toBe('INVALID_INVITE');
  });

  it('se muda al hogar de su pareja y deja el suyo', async () => {
    const repo = await soloRepository();
    repo.partnerInvites.set('KQ7N2X', partnerHousehold(1));
    const result = await new MoveToPartnerHousehold(repo).execute(' kq7n-2x ');
    expect(result.ok && result.value).toBe('household-pareja');
    expect(repo.household?.name).toBe('Casa de Ana');
    expect(repo.household?.members).toHaveLength(2);
  });

  it('no se muda si su hogar ya tiene a su pareja', async () => {
    const repo = await soloRepository();
    repo.household = repo.household && {
      ...repo.household,
      members: [...repo.household.members, ...partnerHousehold(1).members],
    };
    repo.partnerInvites.set('KQ7N2X', partnerHousehold(1));
    const result = await new MoveToPartnerHousehold(repo).execute('KQ7N2X');
    expect(!result.ok && result.error.code).toBe('HOUSEHOLD_NOT_EMPTY');
  });

  it('no se muda a un hogar completo', async () => {
    const repo = await soloRepository();
    repo.partnerInvites.set('KQ7N2X', partnerHousehold(2));
    const result = await new MoveToPartnerHousehold(repo).execute('KQ7N2X');
    expect(!result.ok && result.error.code).toBe('HOUSEHOLD_FULL');
  });
});

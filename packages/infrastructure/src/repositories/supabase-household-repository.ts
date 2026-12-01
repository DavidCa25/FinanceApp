import type {
  DataError,
  Household,
  HouseholdError,
  HouseholdErrorCode,
  HouseholdInvite,
  HouseholdRepository,
} from '@nido/application';
import { domainError, err, ok, type Result } from '@nido/domain';
import type { PostgrestError } from '@supabase/supabase-js';
import { type SupabaseContext, toDataError } from './supabase-context';

const HOUSEHOLD_ERRORS: readonly HouseholdErrorCode[] = [
  'ALREADY_IN_HOUSEHOLD',
  'INVALID_INVITE',
  'HOUSEHOLD_FULL',
  'HOUSEHOLD_NOT_EMPTY',
  'NOT_IN_HOUSEHOLD',
];

const HOUSEHOLD_MESSAGES: Record<HouseholdErrorCode, string> = {
  ALREADY_IN_HOUSEHOLD: 'Ya perteneces a un hogar.',
  INVALID_INVITE: 'El código no existe, ya se usó o venció.',
  HOUSEHOLD_FULL: 'Este hogar ya tiene a sus dos integrantes.',
  HOUSEHOLD_NOT_EMPTY:
    'Tu hogar ya tiene a tu pareja; solo quien está sola o solo en su hogar puede mudarse.',
  NOT_IN_HOUSEHOLD: 'Primero crea tu hogar.',
};

/** Las funciones RPC lanzan el código de negocio como mensaje (ej. «INVALID_INVITE»). */
const toHouseholdError = (error: PostgrestError): HouseholdError => {
  const code = HOUSEHOLD_ERRORS.find((candidate) => error.message.includes(candidate));
  return code ? domainError(code, HOUSEHOLD_MESSAGES[code]) : toDataError(error);
};

export class SupabaseHouseholdRepository implements HouseholdRepository {
  constructor(private readonly context: SupabaseContext) {}

  async findMine(): Promise<Result<Household | null, DataError>> {
    const user = await this.context.userId();
    if (!user.ok) return user;
    const client = this.context.client;

    const { data: membership, error } = await client
      .from('household_members')
      .select('household_id, households(id, name, default_split)')
      .eq('user_id', user.value)
      .maybeSingle();
    if (error) return err(toDataError(error));
    const household = membership?.households as unknown as {
      id: string;
      name: string;
      default_split: 'proportional' | 'equal';
    } | null;
    if (!household) return ok(null);

    const { data: members, error: membersError } = await client
      .from('household_members')
      .select('user_id, role')
      .eq('household_id', household.id)
      .order('joined_at');
    if (membersError) return err(toDataError(membersError));

    const { data: profiles, error: profilesError } = await client
      .from('profiles')
      .select('id, display_name, avatar_url')
      .in(
        'id',
        members.map((member) => member.user_id),
      );
    if (profilesError) return err(toDataError(profilesError));

    return ok({
      id: household.id,
      name: household.name,
      defaultSplit: household.default_split,
      members: members.map((member) => {
        const profile = profiles.find((candidate) => candidate.id === member.user_id);
        return {
          userId: member.user_id,
          role: member.role as 'owner' | 'member',
          displayName: profile?.display_name ?? 'Pareja',
          ...(profile?.avatar_url ? { avatarUrl: profile.avatar_url } : {}),
        };
      }),
    });
  }

  async rename(name: string): Promise<Result<void, DataError>> {
    const householdId = await this.context.householdId();
    if (!householdId.ok) return householdId;
    const { error } = await this.context.client
      .from('households')
      .update({ name })
      .eq('id', householdId.value);
    return error ? err(toDataError(error)) : ok(undefined);
  }

  async create(name: string): Promise<Result<string, HouseholdError>> {
    const { data, error } = await this.context.client.rpc('create_household', { p_name: name });
    if (error) return err(toHouseholdError(error));
    this.context.forgetHousehold();
    return ok(data as string);
  }

  async createInvite(): Promise<Result<HouseholdInvite, HouseholdError>> {
    const { data, error } = await this.context.client.rpc('create_household_invite');
    if (error) return err(toHouseholdError(error));
    const [invite] = data as Array<{ code: string; expires_at: string }>;
    if (!invite) return err(domainError('UNKNOWN', 'No se pudo generar el código.'));
    return ok({ code: invite.code, expiresAt: new Date(invite.expires_at) });
  }

  async join(code: string): Promise<Result<string, HouseholdError>> {
    const { data, error } = await this.context.client.rpc('join_household', { p_code: code });
    if (error) return err(toHouseholdError(error));
    this.context.forgetHousehold();
    return ok(data as string);
  }

  async moveToHousehold(code: string): Promise<Result<string, HouseholdError>> {
    const { data, error } = await this.context.client.rpc('move_to_household', { p_code: code });
    if (error) return err(toHouseholdError(error));
    this.context.forgetHousehold();
    return ok(data as string);
  }
}

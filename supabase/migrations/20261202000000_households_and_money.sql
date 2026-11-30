-- Fase 1: hogar en pareja, cuentas, movimientos, captura por atajos y planeación diaria.
-- Toda tabla con datos de dinero tiene RLS: solo los miembros del hogar acceden, y lo
-- marcado como privado solo lo ve quien lo creó.

create extension if not exists pgcrypto with schema extensions;

-- Funciones internas (no expuestas por la API REST).
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Hogar e invitaciones
-- ---------------------------------------------------------------------------

create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  default_split text not null default 'proportional' check (default_split in ('proportional', 'equal')),
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.household_members (
  household_id uuid not null references public.households (id) on delete cascade,
  -- Una persona pertenece a un solo hogar.
  user_id uuid not null unique references auth.users (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (household_id, user_id)
);

create table public.household_invites (
  -- Sin letras/números confusos (0/O, 1/I).
  code text primary key check (code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  household_id uuid not null references public.households (id) on delete cascade,
  created_by uuid not null references auth.users (id) on delete cascade,
  expires_at timestamptz not null,
  used_by uuid references auth.users (id) on delete set null,
  used_at timestamptz
);

create function private.current_household_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select household_id from public.household_members where user_id = auth.uid()
$$;

create function private.is_household_member(target_household uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.household_members
    where household_id = target_household and user_id = auth.uid()
  )
$$;

grant execute on function private.current_household_id() to authenticated;
grant execute on function private.is_household_member(uuid) to authenticated;

alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.household_invites enable row level security;

create policy "Miembros leen su hogar" on public.households
  for select to authenticated using (private.is_household_member(id));
create policy "Miembros editan su hogar" on public.households
  for update to authenticated
  using (private.is_household_member(id)) with check (private.is_household_member(id));

create policy "Miembros ven a su pareja" on public.household_members
  for select to authenticated using (private.is_household_member(household_id));

create policy "Miembros ven las invitaciones de su hogar" on public.household_invites
  for select to authenticated using (private.is_household_member(household_id));

-- La pareja puede ver el nombre y la foto del otro.
create policy "Miembros del hogar leen el perfil de su pareja" on public.profiles
  for select to authenticated
  using (
    exists (
      select 1 from public.household_members mine
      join public.household_members theirs on theirs.household_id = mine.household_id
      where mine.user_id = (select auth.uid()) and theirs.user_id = profiles.id
    )
  );

create function public.create_household(p_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_household uuid;
begin
  if auth.uid() is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '28000';
  end if;
  if exists (select 1 from public.household_members where user_id = auth.uid()) then
    raise exception 'ALREADY_IN_HOUSEHOLD' using errcode = 'P0001';
  end if;

  insert into public.households (name, created_by) values (btrim(p_name), auth.uid())
    returning id into new_household;
  insert into public.household_members (household_id, user_id, role)
    values (new_household, auth.uid(), 'owner');
  return new_household;
end;
$$;

create function private.random_invite_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  bytes bytea := extensions.gen_random_bytes(6);
  result text := '';
begin
  for i in 0..5 loop
    result := result || substr(alphabet, (get_byte(bytes, i) % length(alphabet)) + 1, 1);
  end loop;
  return result;
end;
$$;

create function public.create_household_invite()
returns table (code text, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  my_household uuid := private.current_household_id();
  new_code text;
  invite_ttl constant interval := interval '24 hours';
  max_members constant int := 2;
begin
  if my_household is null then
    raise exception 'NOT_IN_HOUSEHOLD' using errcode = 'P0001';
  end if;
  if (select count(*) from public.household_members m where m.household_id = my_household) >= max_members then
    raise exception 'HOUSEHOLD_FULL' using errcode = 'P0001';
  end if;

  loop
    new_code := private.random_invite_code();
    begin
      insert into public.household_invites (code, household_id, created_by, expires_at)
        values (new_code, my_household, auth.uid(), now() + invite_ttl);
      exit;
    exception when unique_violation then
      -- Código repetido: se intenta otro.
    end;
  end loop;

  return query select new_code, now() + invite_ttl;
end;
$$;

create function public.join_household(p_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  invite public.household_invites%rowtype;
  max_members constant int := 2;
begin
  if auth.uid() is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '28000';
  end if;
  if exists (select 1 from public.household_members where user_id = auth.uid()) then
    raise exception 'ALREADY_IN_HOUSEHOLD' using errcode = 'P0001';
  end if;

  select * into invite from public.household_invites
    where code = upper(btrim(p_code)) for update;

  if not found or invite.used_at is not null or invite.expires_at < now() then
    raise exception 'INVALID_INVITE' using errcode = 'P0001';
  end if;
  if (select count(*) from public.household_members m where m.household_id = invite.household_id) >= max_members then
    raise exception 'HOUSEHOLD_FULL' using errcode = 'P0001';
  end if;

  insert into public.household_members (household_id, user_id, role)
    values (invite.household_id, auth.uid(), 'member');
  update public.household_invites set used_by = auth.uid(), used_at = now() where code = invite.code;
  return invite.household_id;
end;
$$;

revoke execute on function public.create_household(text) from public, anon;
revoke execute on function public.create_household_invite() from public, anon;
revoke execute on function public.join_household(text) from public, anon;
grant execute on function public.create_household(text) to authenticated;
grant execute on function public.create_household_invite() to authenticated;
grant execute on function public.join_household(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Cuentas y tarjetas
-- ---------------------------------------------------------------------------

create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('credit', 'debit', 'cash', 'other')),
  name text not null check (char_length(btrim(name)) between 1 and 40),
  institution text check (char_length(institution) <= 40),
  last4 text check (last4 ~ '^[0-9]{4}$'),
  -- Nombre con el que aparece en Apple Wallet, para reconocer los pagos del atajo.
  wallet_name text check (char_length(wallet_name) <= 60),
  credit_limit_cents bigint check (credit_limit_cents > 0),
  statement_day smallint check (statement_day between 1 and 31),
  payment_due_day smallint check (payment_due_day between 1 and 31),
  visibility text not null default 'shared' check (visibility in ('shared', 'private', 'totals_only')),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint credit_fields_only_for_credit check (
    kind = 'credit' or (credit_limit_cents is null and statement_day is null and payment_due_day is null)
  )
);

create index accounts_household_idx on public.accounts (household_id);

alter table public.accounts enable row level security;

create policy "Miembros ven cuentas compartidas y las propias" on public.accounts
  for select to authenticated
  using (
    private.is_household_member(household_id)
    and (visibility = 'shared' or owner_id = (select auth.uid()))
  );
create policy "Cada quien crea sus cuentas en su hogar" on public.accounts
  for insert to authenticated
  with check (private.is_household_member(household_id) and owner_id = (select auth.uid()));
create policy "Cada quien edita sus cuentas" on public.accounts
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()) and private.is_household_member(household_id));
create policy "Cada quien borra sus cuentas" on public.accounts
  for delete to authenticated using (owner_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Categorías (catálogo global de solo lectura)
-- ---------------------------------------------------------------------------

create table public.categories (
  id text primary key,
  name text not null,
  concept text not null check (
    concept in ('fixed', 'variable', 'savings', 'investment', 'vacation', 'fun', 'health', 'gifts')
  ),
  is_small_spend boolean not null default false,
  sort_order smallint not null
);

alter table public.categories enable row level security;
create policy "Todos leen el catálogo" on public.categories for select to authenticated using (true);

insert into public.categories (id, name, concept, is_small_spend, sort_order) values
  ('home', 'Hogar y renta', 'fixed', false, 10),
  ('utilities', 'Servicios', 'fixed', false, 20),
  ('subscriptions', 'Suscripciones', 'fixed', false, 30),
  ('groceries', 'Súper', 'variable', false, 40),
  ('food', 'Comida', 'variable', false, 50),
  ('small-spend', 'Hormiga', 'variable', true, 60),
  ('transport', 'Transporte', 'variable', false, 70),
  ('shopping', 'Compras', 'variable', false, 80),
  ('health', 'Salud', 'health', false, 90),
  ('fun', 'Diversión', 'fun', false, 100),
  ('gifts', 'Regalos', 'gifts', false, 110),
  ('travel', 'Viajes', 'vacation', false, 120),
  ('savings', 'Ahorro', 'savings', false, 130),
  ('investment', 'Inversión', 'investment', false, 140),
  ('income', 'Ingreso', 'variable', false, 150),
  ('other', 'Otros', 'variable', false, 160);

-- ---------------------------------------------------------------------------
-- Movimientos
-- ---------------------------------------------------------------------------

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  account_id uuid references public.accounts (id) on delete set null,
  kind text not null default 'expense' check (kind in ('expense', 'income')),
  amount_cents bigint not null check (amount_cents > 0),
  currency text not null default 'MXN' check (currency = 'MXN'),
  occurred_at timestamptz not null default now(),
  merchant text not null default '' check (char_length(merchant) <= 120),
  category_id text references public.categories (id),
  note text check (char_length(note) <= 280),
  status text not null default 'confirmed' check (status in ('pending', 'confirmed', 'discarded')),
  paid_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  split text not null default 'personal' check (split in ('personal', 'equal', 'proportional')),
  visibility text not null default 'shared' check (visibility in ('shared', 'private')),
  source text not null default 'manual' check (
    source in ('manual', 'apple_pay', 'notification', 'screenshot', 'sms', 'email', 'statement', 'receipt')
  ),
  location_lat double precision check (location_lat between -90 and 90),
  location_lng double precision check (location_lng between -180 and 180),
  location_label text check (char_length(location_label) <= 120),
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index transactions_household_date_idx on public.transactions (household_id, occurred_at desc);
create index transactions_household_status_idx on public.transactions (household_id, status);

alter table public.transactions enable row level security;

create policy "Miembros ven movimientos compartidos y los propios" on public.transactions
  for select to authenticated
  using (
    private.is_household_member(household_id)
    and (visibility = 'shared' or created_by = (select auth.uid()))
  );
create policy "Cada quien registra movimientos en su hogar" on public.transactions
  for insert to authenticated
  with check (private.is_household_member(household_id) and created_by = (select auth.uid()));
create policy "Miembros editan lo compartido; lo privado solo su autor" on public.transactions
  for update to authenticated
  using (
    private.is_household_member(household_id)
    and (visibility = 'shared' or created_by = (select auth.uid()))
  )
  with check (private.is_household_member(household_id));
create policy "Cada quien borra sus movimientos" on public.transactions
  for delete to authenticated using (created_by = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Captura: tokens de los atajos y eventos crudos
-- ---------------------------------------------------------------------------

create table public.ingest_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  household_id uuid not null references public.households (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);

alter table public.ingest_tokens enable row level security;
create policy "Cada quien ve sus tokens" on public.ingest_tokens
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Cada quien revoca sus tokens" on public.ingest_tokens
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
-- El hash nunca sale hacia la app: solo se exponen columnas seguras y solo se puede revocar.
revoke all on public.ingest_tokens from authenticated, anon;
grant select (id, user_id, household_id, name, created_at, last_used_at, revoked_at)
  on public.ingest_tokens to authenticated;
grant update (revoked_at) on public.ingest_tokens to authenticated;

create function public.create_ingest_token(p_name text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  my_household uuid := private.current_household_id();
  plain_token text := 'nido_' || encode(extensions.gen_random_bytes(24), 'hex');
begin
  if my_household is null then
    raise exception 'NOT_IN_HOUSEHOLD' using errcode = 'P0001';
  end if;
  insert into public.ingest_tokens (user_id, household_id, name, token_hash)
    values (auth.uid(), my_household, btrim(p_name), encode(extensions.digest(plain_token, 'sha256'), 'hex'));
  -- Se muestra una sola vez; en la base solo queda el hash.
  return plain_token;
end;
$$;

revoke execute on function public.create_ingest_token(text) from public, anon;
grant execute on function public.create_ingest_token(text) to authenticated;

create table public.raw_events (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  channel text not null check (
    channel in ('apple_pay', 'notification', 'screenshot', 'sms', 'email', 'statement', 'receipt')
  ),
  payload jsonb not null,
  received_at timestamptz not null default now(),
  transaction_id uuid references public.transactions (id) on delete set null,
  processing_error text
);

create index raw_events_household_idx on public.raw_events (household_id, received_at desc);

alter table public.raw_events enable row level security;
create policy "Cada quien ve sus eventos crudos" on public.raw_events
  for select to authenticated using (user_id = (select auth.uid()));
-- Solo el backend (service role) inserta eventos.

-- ---------------------------------------------------------------------------
-- Planeación: días de pago, ingresos, presupuesto y metas
-- ---------------------------------------------------------------------------

create table public.pay_schedules (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  frequency text not null check (frequency in ('semi_monthly', 'monthly', 'weekly', 'biweekly')),
  -- Días del mes (31 = último día). Para semanal/catorcenal se usa anchor_date.
  days smallint[] check (days <@ array[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31]::smallint[]),
  anchor_date date,
  non_working_day_policy text not null default 'previous-business-day'
    check (non_working_day_policy in ('previous-business-day', 'next-business-day', 'keep')),
  effective_from date not null default current_date,
  effective_to date,
  created_at timestamptz not null default now(),
  constraint valid_frequency_fields check (
    (frequency = 'semi_monthly' and cardinality(days) = 2)
    or (frequency = 'monthly' and cardinality(days) = 1)
    or (frequency in ('weekly', 'biweekly') and anchor_date is not null)
  ),
  constraint valid_effective_range check (effective_to is null or effective_to >= effective_from)
);

create table public.incomes (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  -- Monto que llega en cada día de pago.
  amount_cents bigint not null check (amount_cents > 0),
  kind text not null default 'fixed' check (kind in ('fixed', 'variable')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.budget_allocations (
  household_id uuid not null references public.households (id) on delete cascade,
  concept text not null check (
    concept in ('fixed', 'variable', 'savings', 'investment', 'vacation', 'fun', 'health', 'gifts')
  ),
  -- Monto asignado por periodo de pago del hogar.
  amount_cents bigint not null check (amount_cents >= 0),
  updated_at timestamptz not null default now(),
  primary key (household_id, concept)
);

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  target_cents bigint not null check (target_cents > 0),
  due_date date not null,
  scope text not null default 'shared' check (scope in ('personal', 'shared')),
  project text check (char_length(project) <= 40),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.goal_milestones (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null references public.goals (id) on delete cascade,
  label text not null check (char_length(btrim(label)) between 1 and 60),
  amount_cents bigint not null check (amount_cents > 0),
  due_date date not null
);

create table public.goal_contributions (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null references public.goals (id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  amount_cents bigint not null check (amount_cents <> 0),
  contributed_on date not null default current_date,
  created_at timestamptz not null default now()
);

create function private.can_access_goal(target_goal uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.goals g
    where g.id = target_goal
      and private.is_household_member(g.household_id)
      and (g.scope = 'shared' or g.created_by = auth.uid())
  )
$$;
grant execute on function private.can_access_goal(uuid) to authenticated;

alter table public.pay_schedules enable row level security;
alter table public.incomes enable row level security;
alter table public.budget_allocations enable row level security;
alter table public.goals enable row level security;
alter table public.goal_milestones enable row level security;
alter table public.goal_contributions enable row level security;

-- Días de pago e ingresos: la pareja los ve (necesarios para el reparto proporcional),
-- pero cada quien solo edita los suyos.
create policy "Miembros ven días de pago" on public.pay_schedules
  for select to authenticated using (private.is_household_member(household_id));
create policy "Cada quien administra sus días de pago" on public.pay_schedules
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and private.is_household_member(household_id));

create policy "Miembros ven ingresos" on public.incomes
  for select to authenticated using (private.is_household_member(household_id));
create policy "Cada quien administra sus ingresos" on public.incomes
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and private.is_household_member(household_id));

create policy "Miembros administran el presupuesto" on public.budget_allocations
  for all to authenticated
  using (private.is_household_member(household_id))
  with check (private.is_household_member(household_id));

create policy "Miembros ven metas compartidas y las propias" on public.goals
  for select to authenticated
  using (private.is_household_member(household_id) and (scope = 'shared' or created_by = (select auth.uid())));
create policy "Cada quien crea metas en su hogar" on public.goals
  for insert to authenticated
  with check (private.is_household_member(household_id) and created_by = (select auth.uid()));
create policy "Metas compartidas las editan ambos; personales su autor" on public.goals
  for update to authenticated
  using (private.is_household_member(household_id) and (scope = 'shared' or created_by = (select auth.uid())))
  with check (private.is_household_member(household_id));
create policy "Cada quien borra sus metas" on public.goals
  for delete to authenticated using (created_by = (select auth.uid()));

create policy "Hitos de metas accesibles" on public.goal_milestones
  for all to authenticated
  using (private.can_access_goal(goal_id)) with check (private.can_access_goal(goal_id));

create policy "Aportes de metas accesibles" on public.goal_contributions
  for select to authenticated using (private.can_access_goal(goal_id));
create policy "Cada quien registra sus aportes" on public.goal_contributions
  for insert to authenticated
  with check (private.can_access_goal(goal_id) and created_by = (select auth.uid()));
create policy "Cada quien borra sus aportes" on public.goal_contributions
  for delete to authenticated using (created_by = (select auth.uid()));

-- updated_at automático
create trigger households_set_updated_at before update on public.households
  for each row execute function public.set_updated_at();
create trigger accounts_set_updated_at before update on public.accounts
  for each row execute function public.set_updated_at();
create trigger transactions_set_updated_at before update on public.transactions
  for each row execute function public.set_updated_at();
create trigger incomes_set_updated_at before update on public.incomes
  for each row execute function public.set_updated_at();
create trigger budget_allocations_set_updated_at before update on public.budget_allocations
  for each row execute function public.set_updated_at();
create trigger goals_set_updated_at before update on public.goals
  for each row execute function public.set_updated_at();

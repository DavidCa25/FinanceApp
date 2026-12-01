-- Fase 3: dinero en pareja (saldos entre ustedes, préstamos), planeación (gastos anuales,
-- inversiones, patrimonio, deducibles, cita de dinero) y el consejero financiero (consejo del día
-- que aprende de sus respuestas).

-- ---------------------------------------------------------------------------
-- Cuentas y movimientos: saldo actual, tasa de la tarjeta y deducibles
-- ---------------------------------------------------------------------------

alter table public.accounts
  -- Saldo que la persona actualiza a mano (débito, efectivo, ahorro): base del patrimonio y del colchón.
  add column current_balance_cents bigint,
  -- Tasa anual de la tarjeta (ej. 65.5): ordena las deudas para la avalancha.
  add column annual_rate_percent numeric(5, 2) check (annual_rate_percent between 0 and 300);

alter table public.transactions
  add column deductible_kind text check (
    deductible_kind in ('medical', 'dental', 'education', 'funeral', 'donation', 'mortgage-interest', 'insurance', 'retirement', 'other')
  );

-- ---------------------------------------------------------------------------
-- Pareja: pagos entre ustedes y préstamos con terceros
-- ---------------------------------------------------------------------------

create table public.settlements (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  from_user uuid not null references auth.users (id) on delete cascade,
  to_user uuid not null references auth.users (id) on delete cascade,
  amount_cents bigint not null check (amount_cents > 0),
  paid_on date not null default current_date,
  note text check (char_length(note) <= 120),
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  check (from_user <> to_user)
);

alter table public.settlements enable row level security;
create policy "Miembros ven los pagos entre ustedes" on public.settlements
  for select to authenticated using (private.is_household_member(household_id));
create policy "Miembros registran pagos entre ustedes" on public.settlements
  for insert to authenticated
  with check (
    private.is_household_member(household_id)
    and created_by = (select auth.uid())
    and (select auth.uid()) in (from_user, to_user)
  );
create policy "Quien lo registró lo borra" on public.settlements
  for delete to authenticated using (created_by = (select auth.uid()));

create table public.loans (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  counterparty text not null check (char_length(btrim(counterparty)) between 1 and 60),
  direction text not null check (direction in ('lent', 'borrowed')),
  principal_cents bigint not null check (principal_cents > 0),
  lent_on date not null default current_date,
  due_date date,
  note text check (char_length(note) <= 120),
  visibility text not null default 'shared' check (visibility in ('shared', 'private')),
  created_at timestamptz not null default now()
);

create table public.loan_payments (
  id uuid primary key default gen_random_uuid(),
  loan_id uuid not null references public.loans (id) on delete cascade,
  amount_cents bigint not null check (amount_cents > 0),
  paid_on date not null default current_date,
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade
);

create function private.can_access_loan(p_loan uuid)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1 from public.loans l
    where l.id = p_loan
      and private.is_household_member(l.household_id)
      and (l.visibility = 'shared' or l.created_by = auth.uid())
  );
$$;
grant execute on function private.can_access_loan(uuid) to authenticated;

alter table public.loans enable row level security;
create policy "Miembros ven préstamos compartidos y los propios" on public.loans
  for select to authenticated
  using (private.is_household_member(household_id) and (visibility = 'shared' or created_by = (select auth.uid())));
create policy "Cada quien registra préstamos" on public.loans
  for insert to authenticated
  with check (private.is_household_member(household_id) and created_by = (select auth.uid()));
create policy "Cada quien borra sus préstamos" on public.loans
  for delete to authenticated using (created_by = (select auth.uid()));

alter table public.loan_payments enable row level security;
create policy "Abonos de préstamos accesibles" on public.loan_payments
  for select to authenticated using (private.can_access_loan(loan_id));
create policy "Registrar abonos de préstamos accesibles" on public.loan_payments
  for insert to authenticated
  with check (private.can_access_loan(loan_id) and created_by = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Planeación: gastos anuales, inversiones, patrimonio y cita de dinero
-- ---------------------------------------------------------------------------

create table public.annual_expenses (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  amount_cents bigint not null check (amount_cents > 0),
  due_month smallint not null check (due_month between 1 and 12),
  due_day smallint not null check (due_day between 1 and 31),
  created_at timestamptz not null default now()
);

alter table public.annual_expenses enable row level security;
create policy "Miembros administran gastos anuales" on public.annual_expenses
  for all to authenticated
  using (private.is_household_member(household_id))
  with check (private.is_household_member(household_id));

create table public.investments (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  kind text not null check (kind in ('cetes', 'afore', 'fund', 'stocks', 'crypto', 'real-estate', 'savings', 'other')),
  current_value_cents bigint not null check (current_value_cents >= 0),
  contributed_cents bigint check (contributed_cents >= 0),
  visibility text not null default 'shared' check (visibility in ('shared', 'private', 'totals_only')),
  updated_at timestamptz not null default now()
);

alter table public.investments enable row level security;
create policy "Miembros ven inversiones compartidas y las propias" on public.investments
  for select to authenticated
  using (private.is_household_member(household_id) and (visibility = 'shared' or owner_id = (select auth.uid())));
create policy "Cada quien registra sus inversiones" on public.investments
  for insert to authenticated
  with check (private.is_household_member(household_id) and owner_id = (select auth.uid()));
create policy "Cada quien actualiza sus inversiones" on public.investments
  for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "Cada quien borra sus inversiones" on public.investments
  for delete to authenticated using (owner_id = (select auth.uid()));

-- Foto mensual del patrimonio (la guarda la tarea diaria) para ver la tendencia.
create table public.net_worth_snapshots (
  household_id uuid not null references public.households (id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  assets_cents bigint not null,
  liabilities_cents bigint not null,
  primary key (household_id, month)
);

alter table public.net_worth_snapshots enable row level security;
create policy "Miembros ven su patrimonio" on public.net_worth_snapshots
  for select to authenticated using (private.is_household_member(household_id));

create table public.money_dates (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  held_on date not null default current_date,
  agreements text not null check (char_length(agreements) <= 2000),
  created_at timestamptz not null default now()
);

alter table public.money_dates enable row level security;
create policy "Miembros ven sus citas de dinero" on public.money_dates
  for select to authenticated using (private.is_household_member(household_id));
create policy "Miembros guardan sus citas de dinero" on public.money_dates
  for insert to authenticated
  with check (private.is_household_member(household_id) and created_by = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Consejero: consejo del día por persona y lo que respondió
-- ---------------------------------------------------------------------------

create table public.daily_tips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  household_id uuid not null references public.households (id) on delete cascade,
  tip_date date not null,
  tip_id text not null check (char_length(tip_id) <= 120),
  kind text not null check (kind in ('insight', 'lesson')),
  topic text not null check (char_length(topic) <= 40),
  title text not null check (char_length(title) <= 160),
  body text not null check (char_length(body) <= 600),
  action text not null check (char_length(action) <= 300),
  source text check (char_length(source) <= 200),
  feedback text check (feedback in ('helpful', 'will-try', 'already-do', 'not-relevant')),
  -- Valor del número que el consejo busca mejorar cuando respondieron «Lo voy a intentar».
  baseline numeric,
  feedback_at timestamptz,
  pushed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, tip_date)
);

create index daily_tips_user_idx on public.daily_tips (user_id, tip_date desc);

alter table public.daily_tips enable row level security;
create policy "Cada quien ve sus consejos" on public.daily_tips
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Cada quien guarda su consejo del día" on public.daily_tips
  for insert to authenticated
  with check (user_id = (select auth.uid()) and private.is_household_member(household_id));
create policy "Cada quien responde su consejo" on public.daily_tips
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
-- La app solo puede contestar; el contenido del consejo no se reescribe.
revoke update on public.daily_tips from authenticated, anon;
grant update (feedback, baseline, feedback_at) on public.daily_tips to authenticated;

-- Todos los días a las 8:00 de la Ciudad de México (14:00 UTC): consejo del día y foto del patrimonio.
select cron.schedule('nido-daily', '0 14 * * *', $$select private.run_job('daily')$$);

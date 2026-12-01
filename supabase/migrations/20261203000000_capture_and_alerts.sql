-- Fase 2: captura automática (notificaciones, SMS, correo, capturas de pantalla, tickets y
-- estados de cuenta), formatos y categorías que el sistema aprende, meses sin intereses,
-- suscripciones, avisos con Web Push, cumpleaños y calendario para iCloud.

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

-- ---------------------------------------------------------------------------
-- Movimientos: devoluciones, moneda extranjera, tarjeta y posibles duplicados
-- ---------------------------------------------------------------------------

alter table public.transactions drop constraint transactions_kind_check;
alter table public.transactions
  add constraint transactions_kind_check check (kind in ('expense', 'income', 'refund')),
  add column card_last4 text check (card_last4 ~ '^[0-9]{4}$'),
  -- Compras en otra moneda: el monto original se guarda y el de pesos se confirma en la bandeja.
  add column original_amount_cents bigint check (original_amount_cents > 0),
  add column original_currency text check (original_currency ~ '^[A-Z]{3}$'),
  add column possible_duplicate_of uuid references public.transactions (id) on delete set null,
  add constraint original_amount_with_currency check (
    (original_amount_cents is null) = (original_currency is null)
  );

-- ---------------------------------------------------------------------------
-- Eventos crudos: todo lo que manda un atajo, se entienda o no
-- ---------------------------------------------------------------------------

alter table public.raw_events
  add column status text not null default 'processed'
    check (status in ('processed', 'unrecognized', 'duplicate', 'failed', 'ignored')),
  -- App o remitente de donde vino (ej. «BBVA México», «Plata», «22621»).
  add column source text check (char_length(source) <= 80),
  -- Texto del aviso tal cual, para mostrarlo y aprender su formato.
  add column message text check (char_length(message) <= 20000);

create index raw_events_unrecognized_idx on public.raw_events (user_id, received_at desc)
  where status = 'unrecognized';

-- Cada quien puede descartar sus avisos no reconocidos; el resto de columnas es del backend.
create policy "Cada quien actualiza sus eventos crudos" on public.raw_events
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke update on public.raw_events from authenticated, anon;
grant update (status, transaction_id) on public.raw_events to authenticated;

-- ---------------------------------------------------------------------------
-- Formatos aprendidos y categorías aprendidas
-- ---------------------------------------------------------------------------

create table public.message_templates (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  channel text not null check (channel in ('notification', 'sms', 'email', 'screenshot')),
  source text check (char_length(source) <= 80),
  pattern text not null check (char_length(pattern) between 1 and 4000),
  example text not null check (char_length(example) <= 4000),
  created_at timestamptz not null default now()
);

create index message_templates_household_idx on public.message_templates (household_id, created_at desc);

alter table public.message_templates enable row level security;
create policy "Miembros ven los formatos aprendidos" on public.message_templates
  for select to authenticated using (private.is_household_member(household_id));
create policy "Miembros enseñan formatos nuevos" on public.message_templates
  for insert to authenticated
  with check (private.is_household_member(household_id) and created_by = (select auth.uid()));
create policy "Miembros borran formatos" on public.message_templates
  for delete to authenticated using (private.is_household_member(household_id));

create table public.category_rules (
  household_id uuid not null references public.households (id) on delete cascade,
  merchant_key text not null check (char_length(merchant_key) between 1 and 120),
  category_id text not null references public.categories (id),
  updated_at timestamptz not null default now(),
  primary key (household_id, merchant_key)
);

alter table public.category_rules enable row level security;
create policy "Miembros administran sus categorías aprendidas" on public.category_rules
  for all to authenticated
  using (private.is_household_member(household_id))
  with check (private.is_household_member(household_id));

-- ---------------------------------------------------------------------------
-- Meses sin intereses y suscripciones
-- ---------------------------------------------------------------------------

create table public.installment_plans (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  account_id uuid references public.accounts (id) on delete set null,
  description text not null check (char_length(btrim(description)) between 1 and 80),
  total_cents bigint not null check (total_cents > 0),
  months smallint not null check (months between 2 and 48),
  first_payment date not null,
  visibility text not null default 'shared' check (visibility in ('shared', 'private')),
  created_at timestamptz not null default now()
);

alter table public.installment_plans enable row level security;
create policy "Miembros ven MSI compartidos y los propios" on public.installment_plans
  for select to authenticated
  using (private.is_household_member(household_id) and (visibility = 'shared' or created_by = (select auth.uid())));
create policy "Cada quien registra sus MSI" on public.installment_plans
  for insert to authenticated
  with check (private.is_household_member(household_id) and created_by = (select auth.uid()));
create policy "Cada quien edita sus MSI" on public.installment_plans
  for update to authenticated
  using (created_by = (select auth.uid())) with check (private.is_household_member(household_id));
create policy "Cada quien borra sus MSI" on public.installment_plans
  for delete to authenticated using (created_by = (select auth.uid()));

-- Las suscripciones se detectan solas; aquí solo se guarda lo que el hogar decidió de cada una.
create table public.subscription_decisions (
  household_id uuid not null references public.households (id) on delete cascade,
  merchant_key text not null check (char_length(merchant_key) between 1 and 120),
  status text not null check (status in ('keep', 'ignored', 'cancelled')),
  updated_at timestamptz not null default now(),
  primary key (household_id, merchant_key)
);

alter table public.subscription_decisions enable row level security;
create policy "Miembros deciden sobre sus suscripciones" on public.subscription_decisions
  for all to authenticated
  using (private.is_household_member(household_id))
  with check (private.is_household_member(household_id));

-- ---------------------------------------------------------------------------
-- Avisos: reglas, avisos generados y suscripciones de Web Push
-- ---------------------------------------------------------------------------

create table public.rule_settings (
  household_id uuid primary key references public.households (id) on delete cascade,
  credit_vs_income_percent smallint not null default 30 check (credit_vs_income_percent between 1 and 100),
  card_limit_percent smallint not null default 70 check (card_limit_percent between 1 and 100),
  installments_vs_income_percent smallint not null default 20 check (installments_vs_income_percent between 1 and 100),
  max_subscriptions_per_kind smallint not null default 3 check (max_subscriptions_per_kind between 1 and 20),
  payment_reminder_days smallint not null default 3 check (payment_reminder_days between 0 and 15),
  small_spend_cap_cents bigint not null default 80000 check (small_spend_cap_cents > 0),
  small_spend_max_ticket_cents bigint not null default 15000 check (small_spend_max_ticket_cents > 0),
  updated_at timestamptz not null default now()
);

alter table public.rule_settings enable row level security;
create policy "Miembros administran sus reglas" on public.rule_settings
  for all to authenticated
  using (private.is_household_member(household_id))
  with check (private.is_household_member(household_id));

create table public.alerts (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  -- Nulo: para los dos. Con valor: solo para esa persona (ej. su tarjeta privada).
  user_id uuid references auth.users (id) on delete cascade,
  rule_id text not null check (char_length(rule_id) <= 40),
  severity text not null check (severity in ('info', 'warning', 'danger')),
  dedupe_key text not null check (char_length(dedupe_key) <= 200),
  title text not null check (char_length(title) <= 120),
  body text not null check (char_length(body) <= 400),
  subject_id uuid,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  pushed_at timestamptz,
  unique (household_id, dedupe_key)
);

create index alerts_household_idx on public.alerts (household_id, created_at desc);

alter table public.alerts enable row level security;
create policy "Miembros ven sus avisos" on public.alerts
  for select to authenticated
  using (private.is_household_member(household_id) and (user_id is null or user_id = (select auth.uid())));
create policy "Miembros marcan avisos como leídos" on public.alerts
  for update to authenticated
  using (private.is_household_member(household_id) and (user_id is null or user_id = (select auth.uid())))
  with check (private.is_household_member(household_id));
-- Solo el backend crea avisos; la app solo los marca como leídos.
revoke insert, update, delete on public.alerts from authenticated, anon;
grant update (read_at) on public.alerts to authenticated;

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  household_id uuid not null references public.households (id) on delete cascade,
  endpoint text not null unique check (endpoint ~ '^https://'),
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

alter table public.push_subscriptions enable row level security;
create policy "Cada quien administra sus dispositivos" on public.push_subscriptions
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and private.is_household_member(household_id));

-- ---------------------------------------------------------------------------
-- Cumpleaños y calendario para iCloud
-- ---------------------------------------------------------------------------

create table public.people (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  relation text check (char_length(relation) <= 40),
  birth_month smallint not null check (birth_month between 1 and 12),
  birth_day smallint not null check (birth_day between 1 and 31),
  birth_year smallint check (birth_year between 1900 and 2100),
  gift_budget_cents bigint check (gift_budget_cents > 0),
  visibility text not null default 'shared' check (visibility in ('shared', 'private')),
  created_at timestamptz not null default now()
);

alter table public.people enable row level security;
create policy "Miembros ven cumpleaños compartidos y los propios" on public.people
  for select to authenticated
  using (private.is_household_member(household_id) and (visibility = 'shared' or created_by = (select auth.uid())));
create policy "Cada quien agrega cumpleaños" on public.people
  for insert to authenticated
  with check (private.is_household_member(household_id) and created_by = (select auth.uid()));
create policy "Cumpleaños compartidos los editan ambos" on public.people
  for update to authenticated
  using (private.is_household_member(household_id) and (visibility = 'shared' or created_by = (select auth.uid())))
  with check (private.is_household_member(household_id));
create policy "Cada quien borra sus cumpleaños" on public.people
  for delete to authenticated using (created_by = (select auth.uid()));

create table public.calendar_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  household_id uuid not null references public.households (id) on delete cascade,
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);

alter table public.calendar_tokens enable row level security;
create policy "Cada quien ve sus calendarios" on public.calendar_tokens
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Cada quien revoca sus calendarios" on public.calendar_tokens
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.calendar_tokens from authenticated, anon;
grant select (id, user_id, household_id, created_at, revoked_at) on public.calendar_tokens to authenticated;
grant update (revoked_at) on public.calendar_tokens to authenticated;

-- Liga privada del calendario: se muestra una sola vez; en la base solo queda el hash.
create function public.create_calendar_token()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  my_household uuid := private.current_household_id();
  plain_token text := 'cal_' || encode(extensions.gen_random_bytes(24), 'hex');
begin
  if my_household is null then
    raise exception 'NOT_IN_HOUSEHOLD' using errcode = 'P0001';
  end if;
  update public.calendar_tokens set revoked_at = now()
    where user_id = auth.uid() and revoked_at is null;
  insert into public.calendar_tokens (user_id, household_id, token_hash)
    values (auth.uid(), my_household, encode(extensions.digest(plain_token, 'sha256'), 'hex'));
  return plain_token;
end;
$$;

revoke execute on function public.create_calendar_token() from public, anon;
grant execute on function public.create_calendar_token() to authenticated;

-- ---------------------------------------------------------------------------
-- Tareas programadas: revisar avisos cada 15 minutos
-- ---------------------------------------------------------------------------

-- Configuración interna: la URL de la API (la pone el despliegue) y el secreto que prueba
-- que la llamada viene de esta base de datos. Nada de esto se expone por la API REST.
create table private.job_settings (
  id boolean primary key default true check (id),
  api_url text check (api_url ~ '^https?://'),
  secret text not null default encode(extensions.gen_random_bytes(32), 'hex')
);
insert into private.job_settings default values;
revoke all on private.job_settings from public, authenticated, anon;

-- La API pregunta si el secreto es correcto; solo el backend puede llamarla.
create function public.verify_job_secret(p_secret text)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (select 1 from private.job_settings where secret = p_secret);
$$;
revoke execute on function public.verify_job_secret(text) from public, anon, authenticated;
grant execute on function public.verify_job_secret(text) to service_role;

-- El despliegue registra aquí la URL pública de la función `api`.
create function private.configure_jobs(p_api_url text)
returns void
language sql
security definer
set search_path = ''
as $$
  update private.job_settings set api_url = rtrim(p_api_url, '/');
$$;
revoke execute on function private.configure_jobs(text) from public, anon, authenticated;

create function private.run_job(p_job text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  settings private.job_settings;
begin
  select * into settings from private.job_settings;
  if settings.api_url is null then
    return;
  end if;
  perform net.http_post(
    url := settings.api_url || '/jobs/' || p_job,
    headers := jsonb_build_object('content-type', 'application/json', 'x-nido-job', settings.secret),
    body := '{}'::jsonb
  );
end;
$$;
revoke execute on function private.run_job(text) from public, anon, authenticated;

select cron.schedule('nido-alerts', '*/15 * * * *', $$select private.run_job('alerts')$$);

-- ---------------------------------------------------------------------------
-- Llaves VAPID de Web Push: la función `api` las genera la primera vez y las guarda aquí.
-- ---------------------------------------------------------------------------

create table private.push_keys (
  id boolean primary key default true check (id),
  public_key text not null,
  private_jwk jsonb not null,
  created_at timestamptz not null default now()
);
revoke all on private.push_keys from public, authenticated, anon;

create function public.get_or_init_push_keys(p_public_key text, p_private_jwk jsonb)
returns table (public_key text, private_jwk jsonb)
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Si dos llamadas compiten, gana la primera y ambas usan las mismas llaves.
  insert into private.push_keys (public_key, private_jwk)
    values (p_public_key, p_private_jwk)
    on conflict (id) do nothing;
  return query select k.public_key, k.private_jwk from private.push_keys k;
end;
$$;
revoke execute on function public.get_or_init_push_keys(text, jsonb) from public, anon, authenticated;
grant execute on function public.get_or_init_push_keys(text, jsonb) to service_role;

create function public.get_push_public_key()
returns text
language sql
security definer
set search_path = ''
stable
as $$
  select public_key from private.push_keys;
$$;
revoke execute on function public.get_push_public_key() from public, anon, authenticated;
grant execute on function public.get_push_public_key() to service_role;

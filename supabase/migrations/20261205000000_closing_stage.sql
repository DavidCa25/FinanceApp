-- Etapa de cierre: transferencias entre cuentas, proyectos, categorías propias, fotos de tickets,
-- MSI detectados en estados de cuenta y borrar la cuenta.

-- ---------------------------------------------------------------------------
-- Proyectos (Wybix, Juliette, Pareja…): agrupan gastos y metas
-- ---------------------------------------------------------------------------

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  emoji text check (char_length(emoji) <= 8),
  visibility text not null default 'shared' check (visibility in ('shared', 'private')),
  archived_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.projects enable row level security;
create policy "Miembros ven proyectos compartidos y los propios" on public.projects
  for select to authenticated
  using (private.is_household_member(household_id) and (visibility = 'shared' or created_by = (select auth.uid())));
create policy "Cada quien crea proyectos" on public.projects
  for insert to authenticated
  with check (private.is_household_member(household_id) and created_by = (select auth.uid()));
create policy "Proyectos compartidos los editan ambos" on public.projects
  for update to authenticated
  using (private.is_household_member(household_id) and (visibility = 'shared' or created_by = (select auth.uid())))
  with check (private.is_household_member(household_id));

-- ---------------------------------------------------------------------------
-- Movimientos: transferencias, proyecto y foto del ticket
-- ---------------------------------------------------------------------------

alter table public.transactions drop constraint transactions_kind_check;
alter table public.transactions
  add constraint transactions_kind_check check (kind in ('expense', 'income', 'refund', 'transfer')),
  -- Transferencia: de `account_id` hacia esta cuenta (ej. de débito a la tarjeta, al efectivo, al ahorro).
  add column transfer_account_id uuid references public.accounts (id) on delete set null,
  add column project_id uuid references public.projects (id) on delete set null,
  -- Ruta de la foto del ticket en Storage (`receipts/<hogar>/<movimiento>.jpg`).
  add column receipt_path text check (char_length(receipt_path) <= 200);

create index transactions_project_idx on public.transactions (project_id) where project_id is not null;

-- ---------------------------------------------------------------------------
-- Categorías propias del hogar, junto al catálogo general
-- ---------------------------------------------------------------------------

alter table public.categories
  add column household_id uuid references public.households (id) on delete cascade,
  add column created_by uuid references auth.users (id) on delete set null,
  alter column id set default 'custom-' || gen_random_uuid()::text,
  add constraint custom_categories_belong_to_household check (
    (household_id is null and id !~ '^custom-') or (household_id is not null and id ~ '^custom-[0-9a-f-]{36}$')
  );

drop policy "Todos leen el catálogo" on public.categories;
create policy "Todos leen el catálogo y las de su hogar" on public.categories
  for select to authenticated
  using (household_id is null or private.is_household_member(household_id));
create policy "Miembros crean categorías propias" on public.categories
  for insert to authenticated
  with check (household_id is not null and private.is_household_member(household_id) and created_by = (select auth.uid()));
create policy "Miembros editan categorías propias" on public.categories
  for update to authenticated
  using (household_id is not null and private.is_household_member(household_id))
  with check (household_id is not null and private.is_household_member(household_id));
create policy "Miembros borran categorías propias" on public.categories
  for delete to authenticated
  using (household_id is not null and private.is_household_member(household_id));
grant insert, update, delete on public.categories to authenticated;

-- Al borrar una categoría propia, sus movimientos quedan sin categoría y se olvida lo aprendido.
alter table public.transactions drop constraint transactions_category_id_fkey;
alter table public.transactions
  add constraint transactions_category_id_fkey foreign key (category_id) references public.categories (id) on delete set null;
alter table public.category_rules drop constraint category_rules_category_id_fkey;
alter table public.category_rules
  add constraint category_rules_category_id_fkey foreign key (category_id) references public.categories (id) on delete cascade;

-- ---------------------------------------------------------------------------
-- MSI detectados en estados de cuenta: sin duplicados al subir el mismo estado dos veces
-- ---------------------------------------------------------------------------

alter table public.installment_plans
  add column source text not null default 'manual' check (source in ('manual', 'statement'));
create unique index installment_plans_detected_idx
  on public.installment_plans (household_id, lower(description), total_cents, months)
  where source = 'statement';

-- ---------------------------------------------------------------------------
-- Cómo se ve cada tarjeta: estilo ilustrado del banco o foto de la tarjeta real
-- ---------------------------------------------------------------------------

alter table public.accounts
  add column card_style text check (char_length(card_style) <= 40),
  -- Foto del frente de la tarjeta en Storage (`cards/<hogar>/<cuenta>.jpg`).
  add column card_image_path text check (char_length(card_image_path) <= 200);

-- ---------------------------------------------------------------------------
-- Fotos de tickets y de tarjetas (Storage privado): cada hogar solo ve su carpeta
-- ---------------------------------------------------------------------------

do $$
begin
  -- En la nube Storage siempre existe; en local solo si se levantó el servicio de Storage.
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
      values
        ('receipts', 'receipts', false, 1048576, array['image/jpeg']),
        ('cards', 'cards', false, 1048576, array['image/jpeg'])
      on conflict (id) do nothing;
    execute $policy$
      create policy "Miembros leen los tickets de su hogar" on storage.objects
        for select to authenticated
        using (bucket_id in ('receipts', 'cards') and private.is_household_member(((storage.foldername(name))[1])::uuid))
    $policy$;
    execute $policy$
      create policy "Miembros suben tickets a su hogar" on storage.objects
        for insert to authenticated
        with check (bucket_id in ('receipts', 'cards') and private.is_household_member(((storage.foldername(name))[1])::uuid))
    $policy$;
    execute $policy$
      create policy "Miembros borran tickets de su hogar" on storage.objects
        for delete to authenticated
        using (bucket_id in ('receipts', 'cards') and private.is_household_member(((storage.foldername(name))[1])::uuid))
    $policy$;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Corregir lo capturado: préstamos, abonos equivocados y acuerdos de la cita de dinero
-- ---------------------------------------------------------------------------

create policy "Cada quien corrige sus préstamos" on public.loans
  for update to authenticated
  using (created_by = (select auth.uid()))
  with check (created_by = (select auth.uid()) and private.is_household_member(household_id));
create policy "Cada quien deshace sus abonos" on public.loan_payments
  for delete to authenticated using (created_by = (select auth.uid()));
create policy "Miembros corrigen los acuerdos de su cita" on public.money_dates
  for update to authenticated
  using (private.is_household_member(household_id))
  with check (private.is_household_member(household_id));

-- ---------------------------------------------------------------------------
-- Borrar mi cuenta: se va todo lo de la persona; el hogar se borra si se queda vacío
-- ---------------------------------------------------------------------------

create function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  my_household uuid := private.current_household_id();
begin
  if me is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '28000';
  end if;
  if my_household is not null
     and (select count(*) from public.household_members where household_id = my_household) = 1 then
    delete from public.households where id = my_household;
  end if;
  -- Borra perfil, membresía, movimientos, tokens y lo demás que es suyo (en cascada).
  delete from auth.users where id = me;
end;
$$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

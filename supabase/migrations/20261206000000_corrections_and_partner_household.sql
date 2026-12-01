-- Correcciones de la etapa de cierre que llegaron después de aplicar 20261205000000 en la nube:
-- permisos para corregir préstamos, abonos y la cita de dinero, y «Unirme al hogar de mi pareja»
-- llevando mis datos (con acceso a las fotos de la carpeta del hogar anterior).
--
-- Una migración ya aplicada no se vuelve a correr: todo cambio nuevo va en un archivo nuevo.
-- Es repetible (crea si falta, reemplaza si existe) porque una base creada desde cero ya trae
-- estas piezas en 20261205000000; la nube, que aplicó una versión anterior, no.

-- ---------------------------------------------------------------------------
-- Fotos de tickets y tarjetas tras mudarse de hogar
-- ---------------------------------------------------------------------------
-- Cuando alguien se muda al hogar de su pareja (`move_to_household`), sus fotos se quedan en la
-- carpeta de su hogar anterior: en Storage los archivos no se pueden renombrar desde la base sin
-- romperlos. Este alias recuerda a qué hogar pertenece ahora esa carpeta vieja.
create table if not exists private.household_folder_aliases (
  old_household_id uuid primary key,
  household_id uuid not null references public.households (id) on delete cascade
);
revoke all on private.household_folder_aliases from public, authenticated, anon;

create or replace function private.can_access_household_folder(p_folder uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_household_member(p_folder)
    or exists (
      select 1 from private.household_folder_aliases alias
      where alias.old_household_id = p_folder and private.is_household_member(alias.household_id)
    )
$$;
grant execute on function private.can_access_household_folder(uuid) to authenticated;

do $$
begin
  -- En la nube Storage siempre existe; en local solo si se levantó el servicio de Storage.
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    drop policy if exists "Miembros leen los tickets de su hogar" on storage.objects;
    drop policy if exists "Miembros borran tickets de su hogar" on storage.objects;
    execute $policy$
      create policy "Miembros leen los tickets de su hogar" on storage.objects
        for select to authenticated
        using (bucket_id in ('receipts', 'cards') and private.can_access_household_folder(((storage.foldername(name))[1])::uuid))
    $policy$;
    execute $policy$
      create policy "Miembros borran tickets de su hogar" on storage.objects
        for delete to authenticated
        using (bucket_id in ('receipts', 'cards') and private.can_access_household_folder(((storage.foldername(name))[1])::uuid))
    $policy$;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Corregir lo capturado: préstamos, abonos equivocados y acuerdos de la cita de dinero
-- ---------------------------------------------------------------------------

drop policy if exists "Cada quien corrige sus préstamos" on public.loans;
create policy "Cada quien corrige sus préstamos" on public.loans
  for update to authenticated
  using (created_by = (select auth.uid()))
  with check (created_by = (select auth.uid()) and private.is_household_member(household_id));
drop policy if exists "Cada quien deshace sus abonos" on public.loan_payments;
create policy "Cada quien deshace sus abonos" on public.loan_payments
  for delete to authenticated using (created_by = (select auth.uid()));
drop policy if exists "Miembros corrigen los acuerdos de su cita" on public.money_dates;
create policy "Miembros corrigen los acuerdos de su cita" on public.money_dates
  for update to authenticated
  using (private.is_household_member(household_id))
  with check (private.is_household_member(household_id));

-- ---------------------------------------------------------------------------
-- Unirme al hogar de mi pareja llevando mis datos
-- ---------------------------------------------------------------------------
-- Si cada quien creó su propio hogar, quien está sola o solo en el suyo se muda al de su pareja
-- con todo lo que registró. Lo privado sigue privado: se conserva quién creó cada cosa y su
-- visibilidad; solo cambia el hogar.

-- Tablas con llave única por hogar: manda lo que ya tenía el hogar destino.
create or replace function private.merge_keyed_household_data(p_from uuid, p_to uuid, p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Presupuesto por concepto, categorías aprendidas, decisiones de suscripciones y reglas de
  -- avisos: el plan del hogar destino es el compartido; lo del hogar viejo solo llena huecos.
  -- Lo que choca se va con el hogar viejo al borrarlo.
  update public.budget_allocations mine set household_id = p_to
    where mine.household_id = p_from
      and not exists (
        select 1 from public.budget_allocations theirs
        where theirs.household_id = p_to and theirs.concept = mine.concept
      );
  update public.category_rules mine set household_id = p_to
    where mine.household_id = p_from
      and not exists (
        select 1 from public.category_rules theirs
        where theirs.household_id = p_to and theirs.merchant_key = mine.merchant_key
      );
  update public.subscription_decisions mine set household_id = p_to
    where mine.household_id = p_from
      and not exists (
        select 1 from public.subscription_decisions theirs
        where theirs.household_id = p_to and theirs.merchant_key = mine.merchant_key
      );
  update public.rule_settings set household_id = p_to
    where household_id = p_from
      and not exists (select 1 from public.rule_settings where household_id = p_to);

  -- Patrimonio mensual: el del hogar nuevo es la suma de los dos.
  update public.net_worth_snapshots theirs
    set assets_cents = theirs.assets_cents + mine.assets_cents,
        liabilities_cents = theirs.liabilities_cents + mine.liabilities_cents
    from public.net_worth_snapshots mine
    where mine.household_id = p_from and theirs.household_id = p_to and theirs.month = mine.month;
  update public.net_worth_snapshots mine set household_id = p_to
    where mine.household_id = p_from
      and not exists (
        select 1 from public.net_worth_snapshots theirs
        where theirs.household_id = p_to and theirs.month = mine.month
      );

  -- Avisos: los «para los dos» del hogar viejo eran solo para esta persona, así que siguen
  -- siendo solo suyos. Si el destino ya tiene el mismo aviso, se queda el del destino.
  update public.alerts mine set household_id = p_to, user_id = coalesce(mine.user_id, p_user)
    where mine.household_id = p_from
      and not exists (
        select 1 from public.alerts theirs
        where theirs.household_id = p_to and theirs.dedupe_key = mine.dedupe_key
      );

  -- MSI detectados en estados de cuenta: si el destino ya tiene uno idéntico, el de esta persona
  -- se conserva como captura manual (no se pierde ni choca con el índice único).
  update public.installment_plans mine set source = 'manual'
    where mine.household_id = p_from
      and mine.source = 'statement'
      and exists (
        select 1 from public.installment_plans theirs
        where theirs.household_id = p_to
          and theirs.source = 'statement'
          and lower(theirs.description) = lower(mine.description)
          and theirs.total_cents = mine.total_cents
          and theirs.months = mine.months
      );
end;
$$;

-- Categorías propias: si el destino ya tiene una con el mismo nombre (sin importar mayúsculas
-- ni espacios), se fusionan en la del destino (sus movimientos y lo aprendido apuntan a ella);
-- las demás se mudan tal cual.
create or replace function private.merge_custom_categories(p_from uuid, p_to uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  duplicate record;
begin
  for duplicate in
    select distinct on (mine.id) mine.id as from_id, theirs.id as to_id
    from public.categories mine
    join public.categories theirs
      on theirs.household_id = p_to and lower(btrim(theirs.name)) = lower(btrim(mine.name))
    where mine.household_id = p_from
    order by mine.id, theirs.sort_order, theirs.id
  loop
    update public.transactions set category_id = duplicate.to_id where category_id = duplicate.from_id;
    update public.category_rules set category_id = duplicate.to_id where category_id = duplicate.from_id;
    delete from public.categories where id = duplicate.from_id;
  end loop;
  update public.categories set household_id = p_to where household_id = p_from;
end;
$$;

create or replace function private.move_household_data(p_from uuid, p_to uuid, p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  -- Tablas que se resuelven aparte (llave por hogar) o que se van con el hogar viejo.
  handled_apart constant text[] := array[
    'household_members', 'household_invites', 'budget_allocations', 'category_rules',
    'subscription_decisions', 'rule_settings', 'net_worth_snapshots', 'alerts'
  ];
  movable record;
  leftover boolean;
begin
  perform private.merge_custom_categories(p_from, p_to);
  perform private.merge_keyed_household_data(p_from, p_to, p_user);

  -- Todo lo demás con `household_id` se muda tal cual (cuentas, movimientos, eventos crudos,
  -- tokens de atajos y calendario, metas, MSI, cumpleaños, préstamos, inversiones, proyectos…).
  -- Se recorre el catálogo para que una tabla nueva no se quede atrás por olvido; si algo no se
  -- pudo mudar, todo se deshace en vez de perder datos.
  for movable in
    select c.table_name
    from information_schema.columns c
    join information_schema.tables t
      on t.table_schema = c.table_schema and t.table_name = c.table_name
    where c.table_schema = 'public'
      and c.column_name = 'household_id'
      and t.table_type = 'BASE TABLE'
      and c.table_name <> all (handled_apart)
  loop
    execute format('update public.%I set household_id = $1 where household_id = $2', movable.table_name)
      using p_to, p_from;
    execute format('select exists (select 1 from public.%I where household_id = $1)', movable.table_name)
      into leftover using p_from;
    if leftover then
      raise exception 'UNMOVED_DATA %', movable.table_name using errcode = 'P0001';
    end if;
  end loop;

  -- Las fotos (`receipts/<hogar>/…`, `cards/<hogar>/…`) se quedan en la carpeta vieja de Storage
  -- y `receipt_path`/`card_image_path` no cambian; el alias da acceso al hogar nuevo.
  update private.household_folder_aliases set household_id = p_to where household_id = p_from;
  insert into private.household_folder_aliases (old_household_id, household_id)
    values (p_from, p_to);
end;
$$;

revoke execute on function private.merge_keyed_household_data(uuid, uuid, uuid) from public, anon, authenticated;
revoke execute on function private.merge_custom_categories(uuid, uuid) from public, anon, authenticated;
revoke execute on function private.move_household_data(uuid, uuid, uuid) from public, anon, authenticated;

create or replace function public.move_to_household(p_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  invite public.household_invites%rowtype;
  old_household uuid;
  max_members constant int := 2;
begin
  if me is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '28000';
  end if;

  select * into invite from public.household_invites
    where code = upper(btrim(p_code)) for update;
  if not found or invite.used_at is not null or invite.expires_at < now() then
    raise exception 'INVALID_INVITE' using errcode = 'P0001';
  end if;

  select household_id into old_household from public.household_members where user_id = me;
  if old_household = invite.household_id then
    raise exception 'ALREADY_IN_HOUSEHOLD' using errcode = 'P0001';
  end if;

  -- Ambos hogares se bloquean en el mismo orden: dos mudanzas cruzadas no se pisan.
  perform 1 from public.households
    where id in (old_household, invite.household_id) order by id for update;

  if old_household is not null
     and (select count(*) from public.household_members where household_id = old_household) > 1 then
    raise exception 'HOUSEHOLD_NOT_EMPTY' using errcode = 'P0001';
  end if;
  if (select count(*) from public.household_members m where m.household_id = invite.household_id) >= max_members then
    raise exception 'HOUSEHOLD_FULL' using errcode = 'P0001';
  end if;

  if old_household is not null then
    perform private.move_household_data(old_household, invite.household_id, me);
    delete from public.household_members where user_id = me;
  end if;

  insert into public.household_members (household_id, user_id, role)
    values (invite.household_id, me, 'member');
  update public.household_invites set used_by = me, used_at = now() where code = invite.code;

  -- El hogar viejo ya está vacío; sus invitaciones y lo que chocó se van con él.
  if old_household is not null then
    delete from public.households where id = old_household;
  end if;
  return invite.household_id;
end;
$$;

revoke execute on function public.move_to_household(text) from public, anon;
grant execute on function public.move_to_household(text) to authenticated;

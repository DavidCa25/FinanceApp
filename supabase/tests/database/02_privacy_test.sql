-- Privacidad entre la pareja: lo compartido lo ven ambos, lo privado solo su autor,
-- y nadie fuera del hogar ve nada.
begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('00000000-0000-0000-0000-0000000000d1', 'david@test.mx', '{"full_name":"David"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b2', 'pareja@test.mx', '{"full_name":"Pareja"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000a3', 'ajeno@test.mx', '{"full_name":"Ajeno"}', 'authenticated', 'authenticated');

insert into public.households (id, name, created_by) values
  ('00000000-0000-0000-0000-0000000000f1', 'Casa', '00000000-0000-0000-0000-0000000000d1');
insert into public.household_members (household_id, user_id, role) values
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000d1', 'owner'),
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000b2', 'member');

-- ---------------------------------------------------------------- David
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}', true);

select lives_ok($$
  insert into public.accounts (id, household_id, kind, name, institution, credit_limit_cents, visibility) values
    ('00000000-0000-0000-0000-00000000c001', '00000000-0000-0000-0000-0000000000f1', 'credit', 'BBVA Azul', 'BBVA', 4500000, 'shared'),
    ('00000000-0000-0000-0000-00000000c002', '00000000-0000-0000-0000-0000000000f1', 'debit', 'Nómina', 'Banamex', null, 'private')
$$, 'David registra una cuenta compartida y una privada');

select throws_ok($$
  insert into public.accounts (household_id, kind, name, statement_day) values
    ('00000000-0000-0000-0000-0000000000f1', 'debit', 'Débito con corte', 10)
$$, '23514', null, 'Una cuenta de débito no puede tener fecha de corte');

select lives_ok($$
  insert into public.transactions (id, household_id, account_id, amount_cents, merchant, status, visibility, split) values
    ('00000000-0000-0000-0000-00000000e001', '00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-00000000c001', 118400, 'Superama', 'pending', 'shared', 'equal'),
    ('00000000-0000-0000-0000-00000000e002', '00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-00000000c002', 8900, 'Regalo sorpresa', 'confirmed', 'private', 'personal')
$$, 'David registra un gasto compartido pendiente y uno privado');

select throws_ok($$
  insert into public.transactions (household_id, amount_cents) values ('00000000-0000-0000-0000-0000000000f1', -5)
$$, '23514', null, 'No se aceptan montos negativos');

select lives_ok($$
  insert into public.goals (id, household_id, name, target_cents, due_date, scope) values
    ('00000000-0000-0000-0000-00000000aa01', '00000000-0000-0000-0000-0000000000f1', 'Playa', 3200000, '2027-08-14', 'shared')
$$, 'David crea una meta compartida');

-- ---------------------------------------------------------------- Pareja
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}', true);

select is((select count(*)::int from public.accounts), 1, 'La pareja solo ve la cuenta compartida');
select is((select count(*)::int from public.transactions), 1, 'La pareja solo ve el gasto compartido');
select is(
  (select count(*)::int from public.transactions where merchant = 'Regalo sorpresa'),
  0,
  'El regalo privado no se ve'
);

select lives_ok($$
  update public.transactions set status = 'confirmed' where id = '00000000-0000-0000-0000-00000000e001'
$$, 'La pareja puede confirmar un gasto compartido');

update public.transactions set note = 'hackeo' where id = '00000000-0000-0000-0000-00000000e002';
select is(
  (select count(*)::int from public.transactions where note = 'hackeo'),
  0,
  'La pareja no puede editar lo privado'
);

select throws_ok($$
  insert into public.accounts (household_id, owner_id, kind, name) values
    ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000d1', 'cash', 'Suplantación')
$$, '42501', null, 'Nadie crea cuentas a nombre del otro');

update public.accounts set name = 'Cambiada' where id = '00000000-0000-0000-0000-00000000c001';
select is(
  (select name from public.accounts where id = '00000000-0000-0000-0000-00000000c001'),
  'BBVA Azul',
  'La pareja no edita las cuentas de David'
);

select lives_ok($$
  insert into public.goals (id, household_id, name, target_cents, due_date, scope) values
    ('00000000-0000-0000-0000-00000000aa02', '00000000-0000-0000-0000-0000000000f1', 'Sorpresa aniversario', 600000, '2027-02-14', 'personal')
$$, 'La pareja crea una meta personal');
select lives_ok($$
  insert into public.goal_contributions (goal_id, amount_cents) values ('00000000-0000-0000-0000-00000000aa02', 50000)
$$, 'Y aporta a su meta');
select is((select count(*)::int from public.goals), 2, 'La pareja ve la meta compartida y la suya');

-- ---------------------------------------------------------------- David otra vez
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}', true);
select is((select count(*)::int from public.goals), 1, 'David no ve la meta personal de su pareja');
select throws_ok($$
  insert into public.goal_contributions (goal_id, amount_cents) values ('00000000-0000-0000-0000-00000000aa02', 100)
$$, '42501', null, 'David no puede aportar a una meta personal ajena');

-- Tokens de atajos: se entrega una vez y el hash nunca sale.
select matches(public.create_ingest_token('iPhone de David'), '^nido_[0-9a-f]{48}$', 'Se crea un token de atajo');
select throws_ok($$ select token_hash from public.ingest_tokens $$, '42501', null, 'La app no puede leer el hash del token');
select is((select count(*)::int from public.ingest_tokens), 1, 'David ve sus tokens (sin el hash)');

-- Eventos crudos: solo el backend los inserta.
select throws_ok($$
  insert into public.raw_events (household_id, user_id, channel, payload) values
    ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000d1', 'apple_pay', '{}')
$$, '42501', null, 'La app no puede insertar eventos crudos');

-- ---------------------------------------------------------------- Ajeno
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a3","role":"authenticated"}', true);
select is(
  (select count(*)::int from public.accounts) + (select count(*)::int from public.transactions) + (select count(*)::int from public.goals),
  0,
  'Alguien fuera del hogar no ve nada'
);

select * from finish();
rollback;

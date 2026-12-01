-- Fase 3: pagos entre la pareja, préstamos privados y consejos personales.
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000d1', 'david@test.mx', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b2', 'pareja@test.mx', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000a3', 'ajeno@test.mx', 'authenticated', 'authenticated');
insert into public.households (id, name, created_by) values
  ('00000000-0000-0000-0000-0000000000f1', 'Casa', '00000000-0000-0000-0000-0000000000d1');
insert into public.household_members (household_id, user_id, role) values
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000d1', 'owner'),
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000b2', 'member');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}', true);

select lives_ok($$
  insert into public.settlements (household_id, from_user, to_user, amount_cents) values
    ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000b2', 50000)
$$, 'David le paga a su pareja');
select throws_ok($$
  insert into public.settlements (household_id, from_user, to_user, amount_cents) values
    ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000a3', 100)
$$, '42501', null, 'No se registran pagos entre otras personas');
select lives_ok($$
  insert into public.loans (id, household_id, counterparty, direction, principal_cents, visibility) values
    ('00000000-0000-0000-0000-00000000aa01', '00000000-0000-0000-0000-0000000000f1', 'Primo', 'lent', 300000, 'private')
$$, 'David registra un préstamo privado');
select lives_ok($$
  insert into public.loan_payments (loan_id, amount_cents) values ('00000000-0000-0000-0000-00000000aa01', 100000)
$$, 'Y un abono');
select lives_ok($$
  insert into public.daily_tips (household_id, tip_date, tip_id, kind, topic, title, body, action) values
    ('00000000-0000-0000-0000-0000000000f1', '2026-12-08', 'lesson:pay-first-10', 'lesson', 'pay-yourself-first', 'Págate primero', 'x', 'y')
$$, 'Se guarda el consejo del día');
select lives_ok($$ update public.daily_tips set feedback = 'will-try', baseline = 2000 $$, 'Y se responde');
select throws_ok($$ update public.daily_tips set title = 'otro' $$, '42501', null, 'Pero no se reescribe');
select throws_ok($$
  insert into public.net_worth_snapshots (household_id, month, assets_cents, liabilities_cents) values
    ('00000000-0000-0000-0000-0000000000f1', '2026-12-01', 1, 0)
$$, '42501', null, 'El patrimonio mensual lo guarda solo el backend');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}', true);
select is((select count(*)::int from public.settlements), 1, 'La pareja ve el pago');
select is(
  (select count(*)::int from public.loans) + (select count(*)::int from public.loan_payments) + (select count(*)::int from public.daily_tips),
  0,
  'Pero no el préstamo privado ni los consejos de David'
);

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a3","role":"authenticated"}', true);
select is((select count(*)::int from public.settlements), 0, 'Alguien de fuera no ve nada');

select * from finish();
rollback;

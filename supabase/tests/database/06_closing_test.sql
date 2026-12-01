-- Etapa de cierre: categorías propias por hogar, proyectos, transferencias y borrar la cuenta.
begin;
create extension if not exists pgtap with schema extensions;
select plan(30);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000d1', 'david@test.mx', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b2', 'pareja@test.mx', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000a3', 'ajeno@test.mx', 'authenticated', 'authenticated');
insert into public.households (id, name, created_by) values
  ('00000000-0000-0000-0000-0000000000f1', 'Casa', '00000000-0000-0000-0000-0000000000d1'),
  ('00000000-0000-0000-0000-0000000000f2', 'Otra', '00000000-0000-0000-0000-0000000000a3');
insert into public.household_members (household_id, user_id, role) values
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000d1', 'owner'),
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000b2', 'member'),
  ('00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-0000000000a3', 'owner');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}', true);

select lives_ok($$
  insert into public.categories (household_id, created_by, name, concept, is_small_spend, sort_order) values
    ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000d1', 'Juliette', 'variable', false, 100)
$$, 'David crea la categoría «Juliette»');
select matches((select id from public.categories where name = 'Juliette'), '^custom-', 'Con id propio');
update public.categories set name = 'Mía' where id = 'groceries';
select isnt((select name from public.categories where id = 'groceries'), 'Mía', 'Nadie cambia el catálogo general');
select lives_ok($$
  insert into public.projects (id, household_id, name) values
    ('00000000-0000-0000-0000-00000000b0b0', '00000000-0000-0000-0000-0000000000f1', 'Wybix')
$$, 'David crea el proyecto Wybix');
select lives_ok($$
  insert into public.transactions (household_id, amount_cents, kind, project_id, category_id) values
    ('00000000-0000-0000-0000-0000000000f1', 500000, 'transfer', null, null),
    ('00000000-0000-0000-0000-0000000000f1', 35000, 'expense', '00000000-0000-0000-0000-00000000b0b0',
     (select id from public.categories where name = 'Juliette'))
$$, 'Registra una transferencia y un gasto del proyecto con la categoría propia');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a3","role":"authenticated"}', true);
select is((select count(*)::int from public.categories where name = 'Juliette'), 0, 'Otro hogar no ve la categoría');
select is((select count(*)::int from public.categories where household_id is null) > 10, true, 'Pero sí el catálogo general');

-- Ajeno borra su cuenta: se va su hogar porque estaba solo.
select lives_ok($$ select public.delete_my_account() $$, 'Ajeno borra su cuenta');
reset role;
select is((select count(*)::int from public.households where id = '00000000-0000-0000-0000-0000000000f2'), 0, 'Su hogar vacío también se borra');
select is((select count(*)::int from auth.users where id = '00000000-0000-0000-0000-0000000000a3'), 0, 'Y su usuario');

-- Corregir lo capturado
reset role;
insert into public.loans (id, household_id, created_by, counterparty, direction, principal_cents) values
  ('00000000-0000-0000-0000-00000000c0c0', '00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000b2', 'Tío', 'lent', 100000);
insert into public.loan_payments (id, loan_id, amount_cents, created_by) values
  ('00000000-0000-0000-0000-00000000c0c1', '00000000-0000-0000-0000-00000000c0c0', 20000, '00000000-0000-0000-0000-0000000000b2');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}', true);
update public.loans set principal_cents = 150000 where id = '00000000-0000-0000-0000-00000000c0c0';
select is((select principal_cents from public.loans where id = '00000000-0000-0000-0000-00000000c0c0'), 150000::bigint, 'Quien registró el préstamo lo corrige');
delete from public.loan_payments where id = '00000000-0000-0000-0000-00000000c0c1';
select is((select count(*)::int from public.loan_payments), 0, 'Y deshace su abono equivocado');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}', true);
update public.loans set principal_cents = 1 where id = '00000000-0000-0000-0000-00000000c0c0';
reset role;
select is((select principal_cents from public.loans where id = '00000000-0000-0000-0000-00000000c0c0'), 150000::bigint, 'Un préstamo lo corrige solo quien lo registró');
insert into public.money_dates (id, household_id, created_by, agreements) values
  ('00000000-0000-0000-0000-00000000d0d0', '00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000b2', 'Ahorrar');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}', true);
update public.money_dates set agreements = 'Ahorrar 2,000' where id = '00000000-0000-0000-0000-00000000d0d0';
select is((select agreements from public.money_dates where id = '00000000-0000-0000-0000-00000000d0d0'), 'Ahorrar 2,000', 'Se corrigen los acuerdos de la cita');

-- Unirme al hogar de mi pareja: Ana y Beto crearon cada quien su hogar; Beto se muda con sus datos.
reset role;
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000e5', 'ana@test.mx', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000c6', 'beto@test.mx', 'authenticated', 'authenticated');
insert into public.households (id, name, created_by) values
  ('00000000-0000-0000-0000-0000000000f5', 'Casa Ana', '00000000-0000-0000-0000-0000000000e5'),
  ('00000000-0000-0000-0000-0000000000f6', 'Casa Beto', '00000000-0000-0000-0000-0000000000c6');
insert into public.household_members (household_id, user_id, role) values
  ('00000000-0000-0000-0000-0000000000f5', '00000000-0000-0000-0000-0000000000e5', 'owner'),
  ('00000000-0000-0000-0000-0000000000f6', '00000000-0000-0000-0000-0000000000c6', 'owner');
insert into public.household_invites (code, household_id, created_by, expires_at) values
  ('MUDA23', '00000000-0000-0000-0000-0000000000f5', '00000000-0000-0000-0000-0000000000e5', now() + interval '1 day'),
  ('VENC23', '00000000-0000-0000-0000-0000000000f5', '00000000-0000-0000-0000-0000000000e5', now() - interval '1 minute'),
  ('LLEN23', '00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000d1', now() + interval '1 day');
insert into public.categories (id, household_id, created_by, name, concept, sort_order) values
  ('custom-00000000-0000-0000-0000-0000000000a5', '00000000-0000-0000-0000-0000000000f5', '00000000-0000-0000-0000-0000000000e5', 'Mascotas', 'variable', 100),
  ('custom-00000000-0000-0000-0000-0000000000a6', '00000000-0000-0000-0000-0000000000f6', '00000000-0000-0000-0000-0000000000c6', ' mascotas ', 'variable', 100);
insert into public.transactions (household_id, created_by, paid_by, amount_cents, merchant, visibility, category_id, receipt_path) values
  ('00000000-0000-0000-0000-0000000000f6', '00000000-0000-0000-0000-0000000000c6', '00000000-0000-0000-0000-0000000000c6', 45000, 'Croquetas', 'shared',
   'custom-00000000-0000-0000-0000-0000000000a6', '00000000-0000-0000-0000-0000000000f6/croquetas.jpg'),
  ('00000000-0000-0000-0000-0000000000f6', '00000000-0000-0000-0000-0000000000c6', '00000000-0000-0000-0000-0000000000c6', 90000, 'Sorpresa', 'private', null, null);
insert into public.budget_allocations (household_id, concept, amount_cents) values
  ('00000000-0000-0000-0000-0000000000f5', 'fun', 30000),
  ('00000000-0000-0000-0000-0000000000f6', 'fun', 99000),
  ('00000000-0000-0000-0000-0000000000f6', 'health', 20000);
insert into public.net_worth_snapshots (household_id, month, assets_cents, liabilities_cents) values
  ('00000000-0000-0000-0000-0000000000f5', '2026-11-01', 100000, 10000),
  ('00000000-0000-0000-0000-0000000000f6', '2026-11-01', 50000, 5000);
insert into storage.objects (bucket_id, name) values
  ('receipts', '00000000-0000-0000-0000-0000000000f6/croquetas.jpg');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c6","role":"authenticated"}', true);
select throws_ok($$ select public.move_to_household('ZZZZZZ') $$, 'P0001', 'INVALID_INVITE', 'Un código que no existe no sirve');
select throws_ok($$ select public.move_to_household('VENC23') $$, 'P0001', 'INVALID_INVITE', 'Un código vencido no sirve');
select throws_ok($$ select public.move_to_household('LLEN23') $$, 'P0001', 'HOUSEHOLD_FULL', 'No se muda a un hogar que ya tiene a sus dos integrantes');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}', true);
select throws_ok($$ select public.move_to_household('MUDA23') $$, 'P0001', 'HOUSEHOLD_NOT_EMPTY', 'Quien ya vive en pareja no puede mudarse');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c6","role":"authenticated"}', true);
select is(public.move_to_household(' muda23 '), '00000000-0000-0000-0000-0000000000f5'::uuid, 'Beto se muda al hogar de Ana');
select is((select count(*)::int from public.transactions where created_by = '00000000-0000-0000-0000-0000000000c6'), 2, 'Beto sigue viendo sus movimientos, también el privado');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e5","role":"authenticated"}', true);
select is((select merchant from public.transactions where created_by = '00000000-0000-0000-0000-0000000000c6'), 'Croquetas', 'Ana ve el gasto compartido de Beto, pero no el privado');
select is((select category_id from public.transactions where merchant = 'Croquetas'), 'custom-00000000-0000-0000-0000-0000000000a5', 'La categoría repetida se fusiona con la de Ana');
select is((select count(*)::int from public.categories where household_id is not null), 1, 'Y no quedan dos «Mascotas»');
select is((select amount_cents from public.budget_allocations where concept = 'fun'), 30000::bigint, 'En el presupuesto manda lo que ya tenía el hogar de Ana');
select is((select amount_cents from public.budget_allocations where concept = 'health'), 20000::bigint, 'Lo que el hogar de Ana no tenía se suma');
select is((select assets_cents - liabilities_cents from public.net_worth_snapshots where month = '2026-11-01'), 135000::bigint, 'El patrimonio del mes suma a los dos');
select is((select count(*)::int from storage.objects where name = '00000000-0000-0000-0000-0000000000f6/croquetas.jpg'), 1, 'Ana ve la foto del ticket que quedó en la carpeta vieja');
select is((select count(*)::int from public.household_members), 2, 'El hogar de Ana queda con los dos');

reset role;
select is((select count(*)::int from public.households where id = '00000000-0000-0000-0000-0000000000f6'), 0, 'El hogar viejo de Beto desaparece');
select is((select used_by from public.household_invites where code = 'MUDA23'), '00000000-0000-0000-0000-0000000000c6'::uuid, 'La invitación queda usada');

select * from finish();
rollback;

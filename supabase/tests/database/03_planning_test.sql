-- Planeación: días de pago, ingresos y presupuesto del hogar.
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000d1', 'david@test.mx', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b2', 'pareja@test.mx', 'authenticated', 'authenticated');
insert into public.households (id, name, created_by) values
  ('00000000-0000-0000-0000-0000000000f1', 'Casa', '00000000-0000-0000-0000-0000000000d1');
insert into public.household_members (household_id, user_id, role) values
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000d1', 'owner'),
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000b2', 'member');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}', true);

select lives_ok($$
  insert into public.pay_schedules (household_id, frequency, days) values
    ('00000000-0000-0000-0000-0000000000f1', 'semi_monthly', '{15,31}')
$$, 'Quincena 15 y último');
select throws_ok($$
  insert into public.pay_schedules (household_id, frequency, days) values
    ('00000000-0000-0000-0000-0000000000f1', 'semi_monthly', '{15}')
$$, '23514', null, 'Una quincena necesita dos días');
select throws_ok($$
  insert into public.pay_schedules (household_id, frequency) values ('00000000-0000-0000-0000-0000000000f1', 'biweekly')
$$, '23514', null, 'Catorcenal requiere fecha de referencia');
select lives_ok($$
  insert into public.incomes (household_id, name, amount_cents) values ('00000000-0000-0000-0000-0000000000f1', 'Sueldo', 870000)
$$, 'David registra su sueldo');
select lives_ok($$
  insert into public.budget_allocations (household_id, concept, amount_cents) values ('00000000-0000-0000-0000-0000000000f1', 'fixed', 500000)
$$, 'David asigna presupuesto');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}', true);
select is((select sum(amount_cents)::bigint from public.incomes), 870000::bigint, 'La pareja ve el ingreso (para el reparto proporcional)');
update public.incomes set amount_cents = 1 where name = 'Sueldo';
select is((select amount_cents from public.incomes where name = 'Sueldo'), 870000::bigint, 'Pero no lo puede modificar');
select lives_ok($$
  update public.budget_allocations set amount_cents = 450000 where concept = 'fixed'
$$, 'El presupuesto lo editan ambos');

select * from finish();
rollback;

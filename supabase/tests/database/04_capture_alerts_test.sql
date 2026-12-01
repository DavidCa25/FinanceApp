-- Fase 2: lo aprendido es del hogar, los avisos los crea solo el backend y los secretos no salen.
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000d1', 'david@test.mx', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b2', 'pareja@test.mx', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000a3', 'ajeno@test.mx', 'authenticated', 'authenticated');
insert into public.households (id, name, created_by) values
  ('00000000-0000-0000-0000-0000000000f1', 'Casa', '00000000-0000-0000-0000-0000000000d1');
insert into public.household_members (household_id, user_id, role) values
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000d1', 'owner'),
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000b2', 'member');
-- El backend guardó un aviso que no entendió y un aviso de regla.
insert into public.raw_events (id, household_id, user_id, channel, payload, status, source, message) values
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000f1',
   '00000000-0000-0000-0000-0000000000d1', 'notification', '{}', 'unrecognized', 'Plata', 'Pagaste $10 en X');
insert into public.alerts (household_id, rule_id, severity, dedupe_key, title, body) values
  ('00000000-0000-0000-0000-0000000000f1', 'small-spend-cap', 'warning', 'k1', 'Hormiga', 'Tope');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}', true);

select is((select count(*)::int from public.raw_events where status = 'unrecognized'), 1, 'David ve su aviso no reconocido');
select lives_ok($$
  insert into public.message_templates (household_id, channel, source, pattern, example) values
    ('00000000-0000-0000-0000-0000000000f1', 'notification', 'Plata', 'Pagaste \$(?<amount>[0-9.,]+)', 'Pagaste $10')
$$, 'David enseña un formato nuevo');
select lives_ok($$
  update public.raw_events set status = 'ignored' where id = '00000000-0000-0000-0000-0000000000e1'
$$, 'David descarta su aviso');
select throws_ok($$
  update public.raw_events set message = 'otro' where id = '00000000-0000-0000-0000-0000000000e1'
$$, '42501', null, 'Pero no puede reescribir el texto original');
select lives_ok($$
  insert into public.category_rules (household_id, merchant_key, category_id) values
    ('00000000-0000-0000-0000-0000000000f1', 'oxxo reforma', 'groceries')
$$, 'El hogar aprende una categoría');
select throws_ok($$
  insert into public.alerts (household_id, rule_id, severity, dedupe_key, title, body) values
    ('00000000-0000-0000-0000-0000000000f1', 'x', 'info', 'k2', 't', 'b')
$$, '42501', null, 'La app no puede crear avisos');
select lives_ok($$ update public.alerts set read_at = now() where dedupe_key = 'k1' $$, 'Pero sí marcarlos como leídos');
select matches(public.create_calendar_token(), '^cal_[0-9a-f]{48}$', 'Se crea la liga del calendario');
select throws_ok($$ select token_hash from public.calendar_tokens $$, '42501', null, 'El hash del calendario no sale');
select throws_ok($$ select public.verify_job_secret('x') $$, '42501', null, 'La app no puede probar secretos de tareas');
select throws_ok($$ select * from private.job_settings $$, '42501', null, 'Ni leer la configuración de tareas');
select lives_ok($$
  insert into public.people (household_id, name, birth_month, birth_day, visibility) values
    ('00000000-0000-0000-0000-0000000000f1', 'Pareja', 2, 14, 'private')
$$, 'David guarda un cumpleaños en secreto');

-- La pareja
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}', true);
select is((select count(*)::int from public.raw_events), 0, 'La pareja no ve los avisos crudos de David');
select is((select count(*)::int from public.message_templates), 1, 'Pero sí aprovecha el formato aprendido');
select is((select count(*)::int from public.people), 0, 'Y no ve el cumpleaños secreto');

-- Alguien de fuera
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a3","role":"authenticated"}', true);
select is(
  (select count(*)::int from public.message_templates) + (select count(*)::int from public.alerts)
    + (select count(*)::int from public.category_rules),
  0,
  'Alguien fuera del hogar no ve nada'
);

select * from finish();
rollback;

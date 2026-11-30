-- Hogar e invitaciones: crear el hogar, invitar con código y unir a la pareja.
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('00000000-0000-0000-0000-0000000000d1', 'david@test.mx', '{"full_name":"David"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b2', 'pareja@test.mx', '{"full_name":"Pareja"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000a3', 'ajeno@test.mx', '{"full_name":"Ajeno"}', 'authenticated', 'authenticated');

create temp table ctx (key text primary key, value text);
grant all on ctx to authenticated;

-- David crea su hogar.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}', true);

select lives_ok($$ insert into ctx select 'household', public.create_household('Casa')::text $$, 'David crea su hogar');
select is((select role from public.household_members where user_id = auth.uid()), 'owner', 'David queda como dueño');
select throws_ok($$ select public.create_household('Otra') $$, 'P0001', 'ALREADY_IN_HOUSEHOLD', 'No puede tener dos hogares');

select lives_ok($$ insert into ctx select 'code', code from public.create_household_invite() $$, 'David genera un código');
select matches((select value from ctx where key = 'code'), '^[A-HJ-NP-Z2-9]{6}$', 'El código tiene 6 caracteres sin confusos');

-- Una persona ajena no ve el hogar.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a3","role":"authenticated"}', true);
select is((select count(*)::int from public.households), 0, 'Ajeno no ve el hogar');
select throws_ok($$ select public.join_household('ZZZZZZ') $$, 'P0001', 'INVALID_INVITE', 'Código inexistente se rechaza');

-- La pareja se une con el código (en minúsculas y con espacios también funciona).
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}', true);
select lives_ok(
  format('select public.join_household(%L)', ' ' || lower((select value from ctx where key = 'code')) || ' '),
  'La pareja se une con el código'
);
select is((select count(*)::int from public.household_members), 2, 'La pareja ve a los dos miembros');
select is(
  (select display_name from public.profiles where id = '00000000-0000-0000-0000-0000000000d1'),
  'David',
  'La pareja ve el perfil de David'
);

-- El código ya no sirve y el hogar está completo.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a3","role":"authenticated"}', true);
select throws_ok(
  format('select public.join_household(%L)', (select value from ctx where key = 'code')),
  'P0001', 'INVALID_INVITE', 'Un código usado no se puede reutilizar'
);
select is(
  (select count(*)::int from public.profiles where id = '00000000-0000-0000-0000-0000000000d1'),
  0,
  'Ajeno no ve el perfil de David'
);

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}', true);
select throws_ok($$ select public.create_household_invite() $$, 'P0001', 'HOUSEHOLD_FULL', 'Hogar de dos: no hay más invitaciones');

-- Un código vencido no funciona.
reset role;
insert into public.households (id, name, created_by) values
  ('00000000-0000-0000-0000-00000000aaaa', 'Otro hogar', '00000000-0000-0000-0000-0000000000a3');
insert into public.household_invites (code, household_id, created_by, expires_at) values
  ('VENC22', '00000000-0000-0000-0000-00000000aaaa', '00000000-0000-0000-0000-0000000000a3', now() - interval '1 minute');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a3","role":"authenticated"}', true);
select throws_ok($$ select public.join_household('VENC22') $$, 'P0001', 'INVALID_INVITE', 'Un código vencido se rechaza');

select * from finish();
rollback;

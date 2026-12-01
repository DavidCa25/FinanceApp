-- Etapa de cierre: categorías propias por hogar, proyectos, transferencias y borrar la cuenta.
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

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

select * from finish();
rollback;

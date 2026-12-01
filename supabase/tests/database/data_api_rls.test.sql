-- Data API access rules (migration 20261201120000_data_api): what `anon` and
-- `authenticated` can read and write, row by row and column by column.
BEGIN;
SELECT plan(27);

-- Fixtures, as the owner: two brokers, A with a published and a draft listing,
-- B with nothing published.
INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('00000000-0000-0000-0000-00000000000a', 'a@test.local', '{"full_name":"Broker A"}'),
  ('00000000-0000-0000-0000-00000000000b', 'b@test.local', '{"full_name":"Broker B"}');

INSERT INTO public.properties
  (id, owner_id, slug, status, kind, deal, title, postal_code, neighborhood, city, state,
   price, area, rooms, built_year, description, images)
VALUES
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'a-published',
   'published', 'apartment', 'rental', 'A published', '01001000', 'Sé', 'São Paulo', 'SP',
   100000, 50, 2, 2000, ARRAY['x'], '[]'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'a-draft',
   'draft', 'apartment', 'rental', 'A draft', '01001000', 'Sé', 'São Paulo', 'SP',
   100000, 50, 2, 2000, ARRAY['x'], '[]');

INSERT INTO public.changelog (tag_name, name, body) VALUES ('v1', 'v1', 'notes');

CREATE FUNCTION pg_temp.act_as(uid uuid) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

-- anon -----------------------------------------------------------------------
SET LOCAL ROLE anon;

SELECT results_eq($$ SELECT slug FROM public.properties WHERE owner_id IN ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b') $$, $$ VALUES ('a-published') $$,
  'anon sees only published listings');
SELECT results_eq($$ SELECT count(*)::int FROM public.changelog WHERE tag_name = 'v1' $$, $$ VALUES (1) $$,
  'anon reads the changelog');
SELECT results_eq($$ SELECT display_name FROM public.profiles WHERE id IN ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b') $$, $$ VALUES ('Broker A') $$,
  'anon sees only brokers with a published listing');
SELECT throws_ok($$ SELECT created_at FROM public.profiles $$, '42501', NULL,
  'anon cannot read profile timestamps');
SELECT throws_ok(
  $$ INSERT INTO public.properties (owner_id, slug, kind, deal, title, postal_code, neighborhood, city, state, price, area, rooms, built_year, description, images)
     VALUES ('00000000-0000-0000-0000-00000000000a', 'anon', 'apartment', 'rental', 't', '01001000', 'n', 'c', 'SP', 1, 1, 1, 2000, ARRAY['x'], '[]') $$,
  '42501', NULL, 'anon cannot insert listings');
SELECT throws_ok($$ UPDATE public.profiles SET phone = '1' $$, '42501', NULL,
  'anon cannot update profiles');
SELECT throws_ok($$ SELECT public.delete_own_account() $$, '42501', NULL,
  'anon cannot call delete_own_account');
SELECT throws_ok($$ DELETE FROM public.properties $$, '42501', NULL,
  'anon cannot delete listings');

-- broker B -------------------------------------------------------------------
RESET ROLE;
SELECT pg_temp.act_as('00000000-0000-0000-0000-00000000000b');
SET LOCAL ROLE authenticated;

SELECT results_eq($$ SELECT slug FROM public.properties WHERE owner_id IN ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b') ORDER BY slug $$, $$ VALUES ('a-published') $$,
  'another broker does not see A''s draft');
SELECT results_eq($$ SELECT count(*)::int FROM public.profiles WHERE id = auth.uid() $$, $$ VALUES (1) $$,
  'a user reads their own profile without listings');
SELECT is_empty(
  $$ UPDATE public.properties SET title = 'hijack' WHERE slug = 'a-published' RETURNING id $$,
  'another broker cannot update A''s listing');
SELECT is_empty($$ UPDATE public.profiles SET phone = '9' WHERE id = '00000000-0000-0000-0000-00000000000a' RETURNING id $$,
  'a user cannot update another profile');
SELECT throws_ok(
  $$ INSERT INTO public.properties (owner_id, slug, kind, deal, title, postal_code, neighborhood, city, state, price, area, rooms, built_year, description, images)
     VALUES ('00000000-0000-0000-0000-00000000000a', 'b-as-a', 'apartment', 'rental', 't', '01001000', 'n', 'c', 'SP', 1, 1, 1, 2000, ARRAY['x'], '[]') $$,
  '42501', NULL, 'a broker cannot insert a listing for someone else');
SELECT throws_ok(
  $$ INSERT INTO public.properties (owner_id, slug, status, kind, deal, title, postal_code, neighborhood, city, state, price, area, rooms, built_year, description, images)
     VALUES (auth.uid(), 'b-published', 'published', 'apartment', 'rental', 't', '01001000', 'n', 'c', 'SP', 1, 1, 1, 2000, ARRAY['x'], '[]') $$,
  '42501', NULL, 'a new listing must start as a draft');
SELECT lives_ok(
  $$ INSERT INTO public.properties (owner_id, slug, kind, deal, title, postal_code, neighborhood, city, state, price, area, rooms, built_year, description, images)
     VALUES (auth.uid(), 'b-draft', 'apartment', 'rental', 't', '01001000', 'n', 'c', 'SP', 1, 1, 1, 2000, ARRAY['x'], '[]') $$,
  'a broker inserts their own draft');
SELECT throws_ok($$ UPDATE public.properties SET slug = 'renamed' WHERE slug = 'b-draft' $$, '42501', NULL,
  'the slug is immutable');
SELECT throws_ok($$ UPDATE public.properties SET owner_id = '00000000-0000-0000-0000-00000000000a' WHERE slug = 'b-draft' $$,
  '42501', NULL, 'the owner is immutable');
SELECT throws_ok($$ UPDATE public.properties SET updated_at = now() - interval '1 day' WHERE slug = 'b-draft' $$,
  '42501', NULL, 'updated_at is not client-writable');

-- broker A -------------------------------------------------------------------
RESET ROLE;
SELECT pg_temp.act_as('00000000-0000-0000-0000-00000000000a');
SET LOCAL ROLE authenticated;

SELECT results_eq($$ SELECT slug FROM public.properties WHERE owner_id IN ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b') ORDER BY slug $$,
  $$ VALUES ('a-draft'), ('a-published') $$, 'the owner sees their drafts');
SELECT isnt_empty($$ UPDATE public.properties SET title = 'edited' WHERE slug = 'a-draft' RETURNING id $$,
  'the owner updates their listing');
SELECT isnt_empty($$ UPDATE public.profiles SET phone = '11999999999', creci = '123' WHERE id = auth.uid() RETURNING id $$,
  'a user updates their own contact');

RESET ROLE;
SELECT ok((SELECT updated_at > created_at OR updated_at = now() FROM public.properties WHERE slug = 'a-draft'),
  'updated_at is set by the trigger');

-- erasure --------------------------------------------------------------------
SELECT pg_temp.act_as('00000000-0000-0000-0000-00000000000b');
SET LOCAL ROLE authenticated;
SELECT results_eq($$ SELECT public.delete_own_account() $$, $$ VALUES (true) $$,
  'a user erases their own account');
RESET ROLE;
SELECT results_eq(
  $$ SELECT (SELECT count(*)::int FROM auth.users WHERE id IN ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b')),
            (SELECT count(*)::int FROM public.properties WHERE owner_id IN ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b')) $$,
  $$ VALUES (1, 2) $$, 'erasure removed only B and cascaded to B''s listings');

-- legacy direct-connection access is gone -----------------------------------
SELECT hasnt_role('imovil_app', 'no runtime role with a database password');
SELECT hasnt_function('public', 'delete_viewer_account', 'no viewer_id-based erasure');
SELECT hasnt_schema('drizzle', 'no Drizzle migration ledger');

SELECT * FROM finish();
ROLLBACK;

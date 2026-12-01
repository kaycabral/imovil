-- Data access moves to the Supabase Data API (docs/adr/0002-native-data-api.md).
--
-- Before: the app connected to Postgres as `imovil_app` with a long-lived
-- password and passed the signed-in user as `imovil.viewer_id`. Now every
-- query goes through the Data API as `anon` (visitor) or `authenticated` (the
-- session user, read from the verified JWT by `auth.uid()`). The app holds no
-- database credential and no secret key.
--
-- Least privilege: Supabase's default grants (ALL to anon/authenticated) are
-- revoked and replaced by the exact columns each role needs, and RLS decides
-- the rows. `FORCE ROW LEVEL SECURITY` stays on.
--
-- Expand only: `imovil_app`, its policies, `delete_viewer_account()` and the
-- Drizzle ledger keep working for the deploy still running; a later
-- migration removes them once this release is live.

-- 1. Nothing new in `public` is reachable through the Data API without an
--    explicit grant (mirrors `auto_expose_new_tables = false` locally).
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON SEQUENCES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon, authenticated;

REVOKE ALL ON public.changelog, public.profiles, public.properties FROM anon, authenticated;

-- service_role (secret key, BYPASSRLS) is never used by the app; local fixtures
-- and seeds use it. Explicit because new tables are not auto-exposed.
GRANT SELECT, INSERT, UPDATE, DELETE ON public.changelog, public.profiles, public.properties
  TO service_role;

-- 2. `updated_at` is the database's job, never the client's.
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER profiles_set_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER properties_set_updated_at
  BEFORE UPDATE ON public.properties
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. changelog: public release notes.
GRANT SELECT ON public.changelog TO anon, authenticated;

CREATE POLICY "changelog: anyone reads" ON public.changelog
  FOR SELECT TO anon, authenticated
  USING (true);

-- 4. properties: published listings are public; drafts and paused ones only
--    for their owner. A broker inserts drafts as themself and edits only their
--    own rows; `id`, `owner_id`, `slug` and timestamps never change.
GRANT SELECT ON public.properties TO anon, authenticated;
GRANT INSERT (
  owner_id, slug, status, kind, deal, title, subtitle, postal_code, street, neighborhood,
  city, state, lat, lng, price, condo, iptu, area, rooms, suites, parking, floor,
  pet_friendly, furnished, transit_distance_min, transit_label, built_year, description,
  details, images
) ON public.properties TO authenticated;
GRANT UPDATE (
  status, kind, deal, title, subtitle, postal_code, street, neighborhood, city, state,
  lat, lng, price, condo, iptu, area, rooms, suites, parking, floor, pet_friendly,
  furnished, transit_distance_min, transit_label, built_year, description, details, images
) ON public.properties TO authenticated;

CREATE POLICY "properties: anyone reads published" ON public.properties
  FOR SELECT TO anon, authenticated
  USING (status = 'published');

CREATE POLICY "properties: owner reads own" ON public.properties
  FOR SELECT TO authenticated
  USING (owner_id = (SELECT auth.uid()));

CREATE POLICY "properties: owner inserts own drafts" ON public.properties
  FOR INSERT TO authenticated
  WITH CHECK (owner_id = (SELECT auth.uid()) AND status = 'draft');

CREATE POLICY "properties: owner updates own" ON public.properties
  FOR UPDATE TO authenticated
  USING (owner_id = (SELECT auth.uid()))
  WITH CHECK (owner_id = (SELECT auth.uid()));

-- 5. profiles: the broker card (name, photo, contact) is public once the
--    broker has a published listing; the user always sees their own. Only the
--    contact fields are writable; timestamps are never exposed.
GRANT SELECT (id, display_name, avatar_url, phone, creci) ON public.profiles TO anon, authenticated;
GRANT UPDATE (phone, creci) ON public.profiles TO authenticated;

CREATE POLICY "profiles: anyone reads published brokers" ON public.profiles
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.properties p
      WHERE p.owner_id = profiles.id AND p.status = 'published'
    )
  );

CREATE POLICY "profiles: user reads own" ON public.profiles
  FOR SELECT TO authenticated
  USING (id = (SELECT auth.uid()));

CREATE POLICY "profiles: user updates own" ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = (SELECT auth.uid()))
  WITH CHECK (id = (SELECT auth.uid()));

-- 6. Account erasure (LGPD): the session user deletes their own auth user; the
--    FKs cascade auth.users -> profiles -> properties. The identity comes from
--    the verified JWT (`auth.uid()`), never from an argument. Storage objects
--    are removed beforehand through the Storage API.
CREATE OR REPLACE FUNCTION public.delete_own_account()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  viewer uuid := auth.uid();
BEGIN
  IF viewer IS NULL THEN
    RAISE EXCEPTION 'delete_own_account: no signed-in viewer' USING ERRCODE = '42501';
  END IF;
  DELETE FROM auth.users WHERE id = viewer;
  RETURN FOUND;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.delete_own_account() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_own_account() TO authenticated;

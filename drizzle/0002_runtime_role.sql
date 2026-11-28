-- Runtime role of the app (server components, server actions, proxy, health).
--
-- `postgres` owns the tables and has BYPASSRLS: connected as it, a SQL bug or
-- an injection sees and changes every row. The app connects as `imovil_app`
-- instead: not an owner, no BYPASSRLS, only the grants the app uses, and every
-- row filtered by the policies below. Migrations keep running as `postgres`.
--
-- The role is created NOLOGIN. Giving it a password is a manual step of the
-- project owner, run once in the SQL Editor (never in a migration):
--   alter role imovil_app with login password '<strong password>';
--
-- The signed-in user travels as the transaction-local setting
-- `imovil.viewer_id` (`withViewer` in src/db/db.ts); unset means anonymous.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'imovil_app') THEN
    CREATE ROLE imovil_app NOLOGIN NOINHERIT;
  END IF;
END
$$;--> statement-breakpoint

COMMENT ON ROLE imovil_app IS
  'Runtime role of the imovil app: reads/writes public.profiles and public.properties, reads public.changelog, always under RLS. Not an owner.';--> statement-breakpoint

GRANT USAGE ON SCHEMA public TO imovil_app;--> statement-breakpoint

-- Least privilege: no DELETE, no TRUNCATE, updates limited to the columns the
-- app writes (never `id`, `owner_id`, `slug`, `created_at`).
GRANT SELECT ON public.changelog TO imovil_app;--> statement-breakpoint
GRANT SELECT ON public.profiles TO imovil_app;--> statement-breakpoint
GRANT UPDATE (phone, creci, updated_at) ON public.profiles TO imovil_app;--> statement-breakpoint
GRANT SELECT, INSERT ON public.properties TO imovil_app;--> statement-breakpoint
GRANT UPDATE (
  status, kind, deal, title, subtitle, postal_code, street, neighborhood, city, state,
  lat, lng, price, condo, iptu, area, rooms, suites, parking, floor, pet_friendly,
  furnished, transit_distance_min, transit_label, built_year, description, details,
  images, updated_at
) ON public.properties TO imovil_app;--> statement-breakpoint

-- Policies apply to imovil_app only; the PostgREST roles (anon, authenticated)
-- still get nothing. FORCE makes them bind a non-bypass owner too.
ALTER TABLE public.profiles FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.properties FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.changelog FORCE ROW LEVEL SECURITY;--> statement-breakpoint

CREATE POLICY "changelog: app reads" ON public.changelog
  FOR SELECT TO imovil_app
  USING (true);--> statement-breakpoint

-- Published listings are public; drafts and paused ones only for their owner.
CREATE POLICY "properties: app reads published or own" ON public.properties
  FOR SELECT TO imovil_app
  USING (
    status = 'published'
    OR owner_id = (SELECT nullif(current_setting('imovil.viewer_id', true), '')::uuid)
  );--> statement-breakpoint

CREATE POLICY "properties: app inserts own drafts" ON public.properties
  FOR INSERT TO imovil_app
  WITH CHECK (
    owner_id = (SELECT nullif(current_setting('imovil.viewer_id', true), '')::uuid)
    AND status = 'draft'
  );--> statement-breakpoint

CREATE POLICY "properties: app updates own" ON public.properties
  FOR UPDATE TO imovil_app
  USING (owner_id = (SELECT nullif(current_setting('imovil.viewer_id', true), '')::uuid))
  WITH CHECK (owner_id = (SELECT nullif(current_setting('imovil.viewer_id', true), '')::uuid));--> statement-breakpoint

-- A profile is readable by its user and, as the broker card, by anyone once it
-- has a published listing.
CREATE POLICY "profiles: app reads own or published broker" ON public.profiles
  FOR SELECT TO imovil_app
  USING (
    id = (SELECT nullif(current_setting('imovil.viewer_id', true), '')::uuid)
    OR EXISTS (
      SELECT 1 FROM public.properties p
      WHERE p.owner_id = profiles.id AND p.status = 'published'
    )
  );--> statement-breakpoint

CREATE POLICY "profiles: app updates own" ON public.profiles
  FOR UPDATE TO imovil_app
  USING (id = (SELECT nullif(current_setting('imovil.viewer_id', true), '')::uuid))
  WITH CHECK (id = (SELECT nullif(current_setting('imovil.viewer_id', true), '')::uuid));

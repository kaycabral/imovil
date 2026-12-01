-- Contract of 20261201120000_data_api: the app reads and writes through the
-- Data API only (ADR 0002), so the direct-connection runtime role, its
-- policies, the viewer_id-based erasure function and the Drizzle migration
-- ledger go away.

DROP POLICY IF EXISTS "changelog: app reads" ON public.changelog;
DROP POLICY IF EXISTS "properties: app reads published or own" ON public.properties;
DROP POLICY IF EXISTS "properties: app inserts own drafts" ON public.properties;
DROP POLICY IF EXISTS "properties: app updates own" ON public.properties;
DROP POLICY IF EXISTS "profiles: app reads own or published broker" ON public.profiles;
DROP POLICY IF EXISTS "profiles: app updates own" ON public.profiles;

DROP FUNCTION IF EXISTS public.delete_viewer_account();

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'imovil_app') THEN
    REVOKE ALL ON ALL TABLES IN SCHEMA public FROM imovil_app;
    REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM imovil_app;
    REVOKE ALL ON SCHEMA public FROM imovil_app;
    DROP ROLE imovil_app;
  END IF;
END
$$;

DROP SCHEMA IF EXISTS drizzle CASCADE;

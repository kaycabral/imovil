-- Account erasure (LGPD): the signed-in user deletes their own auth user, and
-- the FKs cascade auth.users -> profiles -> properties. The runtime role
-- (`imovil_app`) has no rights on `auth`, and the app holds no Supabase secret
-- key, so this SECURITY DEFINER function (owned by the migration owner) does
-- the delete. It takes no argument: it only ever deletes the session user set
-- by `withViewer` (`imovil.viewer_id`, from a verified session), and only
-- `imovil_app` may call it. Storage objects are removed beforehand through the
-- Storage API (direct deletes on storage tables are blocked).
CREATE OR REPLACE FUNCTION public.delete_viewer_account()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  viewer uuid := nullif(current_setting('imovil.viewer_id', true), '')::uuid;
BEGIN
  IF viewer IS NULL THEN
    RAISE EXCEPTION 'delete_viewer_account: no signed-in viewer' USING ERRCODE = '42501';
  END IF;
  DELETE FROM auth.users WHERE id = viewer;
  RETURN FOUND;
END;
$$;--> statement-breakpoint

REVOKE EXECUTE ON FUNCTION public.delete_viewer_account() FROM PUBLIC, anon, authenticated;--> statement-breakpoint

GRANT EXECUTE ON FUNCTION public.delete_viewer_account() TO imovil_app;

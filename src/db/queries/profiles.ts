import type { ImovilClient } from '../client'

export type Profile = {
  id: string
  displayName: string | null
  avatarUrl: string | null
  phone: string | null
  creci: string | null
}

/**
 * Null when the profile does not exist or is not visible: RLS shows a profile
 * to its user and, as the broker card, to anyone once it has a published listing.
 */
export async function getProfile(db: ImovilClient, id: string): Promise<Profile | null> {
  const { data, error } = await db
    .from('profiles')
    .select('id, display_name, avatar_url, phone, creci')
    .eq('id', id)
    .maybeSingle()
  if (error) throw error
  return data
    ? {
        id: data.id,
        displayName: data.display_name,
        avatarUrl: data.avatar_url,
        phone: data.phone,
        creci: data.creci,
      }
    : null
}

/**
 * Broker contact shown on listings. RLS lets a user update only their own
 * profile; `updated_at` is set by the database. False when no row was updated.
 */
export async function updateProfileContact(
  db: ImovilClient,
  id: string,
  contact: { phone: string; creci: string },
): Promise<boolean> {
  const { data, error } = await db
    .from('profiles')
    .update({ phone: contact.phone, creci: contact.creci })
    .eq('id', id)
    .select('id')
  if (error) throw error
  return data.length > 0
}

/**
 * Erases the session user's account (LGPD): `delete_own_account()` deletes the
 * auth user identified by the verified JWT, which cascades to the profile and
 * every listing. False when the user no longer exists.
 */
export async function deleteOwnAccount(db: ImovilClient): Promise<boolean> {
  const { data, error } = await db.rpc('delete_own_account')
  if (error) throw error
  return data
}

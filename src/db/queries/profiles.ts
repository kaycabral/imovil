import { withViewer } from '@/db/db'
import { profiles } from '@/db/schema'
import { eq, sql } from 'drizzle-orm'

export type Profile = {
  id: string
  displayName: string | null
  avatarUrl: string | null
  phone: string | null
  creci: string | null
}

/**
 * Null when the profile does not exist or is not visible to `viewerId`: RLS
 * shows a profile to its user and, as the broker card, to anyone once it has a
 * published listing.
 */
export async function getProfile(id: string, viewerId: string | null): Promise<Profile | null> {
  const [row] = await withViewer(viewerId, (tx) =>
    tx
      .select({
        id: profiles.id,
        displayName: profiles.displayName,
        avatarUrl: profiles.avatarUrl,
        phone: profiles.phone,
        creci: profiles.creci,
      })
      .from(profiles)
      .where(eq(profiles.id, id))
      .limit(1),
  )
  return row ?? null
}

/**
 * Broker contact shown on listings, written as the user `id` itself (RLS lets a
 * user update only their own profile). Returns false when the row does not exist.
 */
export async function updateProfileContact(
  id: string,
  contact: { phone: string; creci: string },
): Promise<boolean> {
  const rows = await withViewer(id, (tx) =>
    tx
      .update(profiles)
      .set({ ...contact, updatedAt: sql`now()` })
      .where(eq(profiles.id, id))
      .returning({ id: profiles.id }),
  )
  return rows.length > 0
}

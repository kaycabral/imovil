'use server'

import { getServerUser } from '@/lib/auth/server'
import { deleteViewerAccount } from '@/lib/db'
import { PROPERTY_IMAGES_BUCKET } from '@/lib/supabase/storage'
import { logger } from '@cbrl/log'
import { createSupabaseServerClient } from '@cbrl/supabase/server'

export type DeleteAccountResult = { ok: true } | { ok: false; error: string }

const FAILED = 'Não foi possível excluir a conta. Tente novamente.'
const PAGE = 1000

/**
 * Erases the signed-in user's account (LGPD): first their listing photos (the
 * `<userId>/` folder of the bucket, through the Storage API with their own
 * session — the policies allow only that folder), then the auth user, which
 * cascades to the profile and every listing (`delete_viewer_account()`), and
 * finally the session cookies. The client then leaves for the home page.
 */
export async function deleteAccount(): Promise<DeleteAccountResult> {
  const user = await getServerUser()
  if (!user) return { ok: false, error: 'Sessão expirada — entre novamente.' }
  const supabase = await createSupabaseServerClient()
  if (!supabase) return { ok: false, error: FAILED }

  try {
    const bucket = supabase.storage.from(PROPERTY_IMAGES_BUCKET)
    for (;;) {
      const { data, error } = await bucket.list(user.id, { limit: PAGE })
      if (error) throw error
      if (data.length === 0) break
      const removed = await bucket.remove(data.map((file) => `${user.id}/${file.name}`))
      if (removed.error) throw removed.error
      if (data.length < PAGE) break
    }

    await deleteViewerAccount(user.id)
  } catch (error) {
    logger.error('account deletion failed', { err: error })
    return { ok: false, error: FAILED }
  }

  // The auth user is gone: only the cookies are left to clear.
  await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined)
  return { ok: true }
}

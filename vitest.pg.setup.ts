import { enableLocalRuntimeLogin } from '@/db'
import { imovilOwnerDb } from '@/db/owner'

/**
 * Once per run, as the owner (`POSTGRES_URL`): apply the migrations and let the
 * runtime role log in on the local stack. The test workers connect as it
 * through `IMOVIL_DATABASE_URL` (vitest.pg.config.ts).
 */
export default async function setup(): Promise<void> {
  const ownerUrl = process.env.POSTGRES_URL
  if (!ownerUrl) throw new Error('POSTGRES_URL (owner, local stack) is required')
  try {
    await imovilOwnerDb.migrate({ connectionString: ownerUrl })
    await enableLocalRuntimeLogin(imovilOwnerDb.db())
  } finally {
    await imovilOwnerDb.close()
  }
}

// Apply the `drizzle/` migrations to the LOCAL Supabase stack (run by
// `pnpm db:start`) and let the runtime role `imovil_app` log in with its local
// password, so the app, E2E and the integration suite connect as it. Production
// runs `pnpm db:migrate` from CI and sets the role's password by hand.

import { enableLocalRuntimeLogin } from '@/db'
import { imovilOwnerDb } from '@/db/owner'
import { readLocalSupabase } from '@cbrl/supabase/local'

async function main(): Promise<void> {
  const ownerUrl = readLocalSupabase().dbUrl
  process.env.POSTGRES_URL = ownerUrl
  try {
    await imovilOwnerDb.migrate({ connectionString: ownerUrl })
    await enableLocalRuntimeLogin(imovilOwnerDb.db())
    console.log('imovil migrations applied to the local stack; imovil_app can log in')
  } finally {
    await imovilOwnerDb.close()
  }
}

main().catch((err: unknown) => {
  console.error(err)
  process.exitCode = 1
})

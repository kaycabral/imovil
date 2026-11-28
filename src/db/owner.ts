import { supabaseSsl } from '@cbrl/pg'
import { createDrizzleDatabase } from '@cbrl/pg/drizzle'
import { migrationsFolder } from './db'
import * as schema from './schema'

/**
 * Owner connection (`POSTGRES_URL`, the `postgres` user, which bypasses RLS):
 * migrations, local seeds and test fixtures only. The app never imports it —
 * `@/db` (and so `@/lib/db`) does not re-export this module; import it as
 * `@/db/owner` from scripts, `e2e/` and tests.
 */
export const imovilOwnerDb = createDrizzleDatabase({
  connectionStringEnvVar: 'POSTGRES_URL',
  database: 'imovil-owner',
  ssl: supabaseSsl,
  schema,
  migrationsFolder,
})

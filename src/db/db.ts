import { supabaseSsl } from '@cbrl/pg'
import { createDrizzleDatabase } from '@cbrl/pg/drizzle'
import { sql } from 'drizzle-orm'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import * as schema from './schema'

/** `drizzle/`, shared with the owner connection in `./owner`. */
export const migrationsFolder = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../drizzle',
)

/**
 * Postgres for the app at runtime (Supabase in production, the local Supabase
 * stack in dev/tests): Drizzle on the `@cbrl/pg` registered pool (bounded
 * timeouts, idle-error handler, process-wide registry). Nothing opens until
 * first use.
 *
 * `IMOVIL_DATABASE_URL` logs in as `imovil_app` (migration `0002_runtime_role`):
 * not the table owner, minimal grants, every row filtered by RLS. Rows that
 * depend on the signed-in user are only visible inside `withViewer`. Never
 * point it at the `postgres` user, which bypasses RLS (see
 * docs/adr/0001-runtime-database-role.md).
 *
 * Password mode only, transaction pooler (port 6543). Supabase hosts are
 * verified against the pinned root CA (`supabaseSsl`), and the URL's `ssl*`
 * params are stripped so they cannot override that pin. Migrations run on the
 * owner connection (`./owner`), never here.
 */
export const imovilDb = createDrizzleDatabase({
  connectionStringEnvVar: 'IMOVIL_DATABASE_URL',
  database: 'imovil',
  ssl: supabaseSsl,
  schema,
  migrationsFolder,
})

export type ImovilDb = ReturnType<typeof imovilDb.db>

/** A Drizzle client or one of its transactions: what the query helpers run on. */
export type ImovilExecutor = Pick<ImovilDb, 'select' | 'insert' | 'update' | 'execute'>

/**
 * Runs `fn` in a transaction where the RLS policies see `viewerId` as the
 * signed-in user (`imovil.viewer_id`, transaction-local, so it never leaks to
 * the next client of a pooled connection). `null` is an anonymous visitor.
 *
 * The id must come from a verified session (`getServerUser`), never from input.
 */
export async function withViewer<T>(
  viewerId: string | null,
  fn: (tx: ImovilExecutor) => Promise<T>,
): Promise<T> {
  return imovilDb.db().transaction(async (tx) => {
    if (viewerId !== null) {
      await tx.execute(sql`select set_config('imovil.viewer_id', ${viewerId}, true)`)
    }
    return fn(tx)
  })
}

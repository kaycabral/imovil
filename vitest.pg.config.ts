import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

const here = path.dirname(fileURLToPath(import.meta.url))

/** Same local database as the owner URL, as `imovil_app` (password set by the global setup). */
function runtimeUrlOf(ownerUrl: string): string {
  const url = new URL(ownerUrl)
  url.username = 'imovil_app'
  url.password = 'imovil_app'
  return url.toString()
}

const ownerUrl = process.env.POSTGRES_URL
const runtimeUrl =
  process.env.IMOVIL_DATABASE_URL ?? (ownerUrl ? runtimeUrlOf(ownerUrl) : undefined)

// Postgres integration suite: runs against a REAL database from
// `POSTGRES_URL` (the local Supabase stack — it ships the `auth` and `storage`
// schemas the migrations reference)
// so constraints and RLS are proven natively. The setup migrates as the owner
// and the queries under test connect as the runtime role `imovil_app`
// (`IMOVIL_DATABASE_URL`, derived from `POSTGRES_URL` when unset), like
// production. Files share one database and truncate between tests, hence no
// file parallelism.
export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(here, 'src'),
    },
  },
  test: {
    environment: 'node',
    include: ['src/db/**/*.pg.test.ts'],
    globalSetup: ['./vitest.pg.setup.ts'],
    env: runtimeUrl ? { IMOVIL_DATABASE_URL: runtimeUrl } : {},
    testTimeout: 30_000,
    hookTimeout: 30_000,
    fileParallelism: false,
  },
})

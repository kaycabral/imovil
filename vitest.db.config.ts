import { readLocalSupabase } from '@cbrl/supabase/local'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { configDefaults, defineConfig } from 'vitest/config'

// Data API integration suite (`src/**/*.db.test.ts`) against the LOCAL stack
// (`pnpm db:start`): URL and keys come from `supabase status`, so it can never
// point anywhere else.
const local = readLocalSupabase()
const here = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  resolve: { alias: { '@': path.resolve(here, 'src') } },
  test: {
    environment: 'node',
    include: ['src/**/*.db.test.ts'],
    exclude: [...configDefaults.exclude],
    env: {
      NEXT_PUBLIC_SUPABASE_URL: local.apiUrl,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: local.publishableKey,
      SUPABASE_SECRET_KEY: local.secretKey,
    },
  },
})

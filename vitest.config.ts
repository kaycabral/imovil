import { coverageBase } from '@cbrl/testing/vitest'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { configDefaults, defineConfig } from 'vitest/config'

const here = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(here, 'src'),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./vitest.setup.ts'],
    // `readBackend` lives in `@cbrl/next/server` and logs through `@cbrl/log`:
    // inlining it lets `vi.mock('@cbrl/log')` reach that import too.
    server: { deps: { inline: ['@cbrl/next'] } },
    include: ['src/**/*.test.{ts,tsx}'],
    // The Data API suite needs the local Supabase stack: `vitest.db.config.ts`.
    exclude: [...configDefaults.exclude, 'src/**/*.db.test.ts'],
    // Unit-coverage ratchet (autoUpdate = one-way, só sobe). O seed honesto é
    // gravado pelo primeiro run com --coverage; piso anti-regressão depois.
    // Rebaixado uma vez ao adotar os pacotes @cbrl/*: o código bem testado que
    // saiu do app (auth, BR utils, safeNext, readBackend) leva os testes junto pro toolkit.
    // De novo ao tirar o menu da conta do portal público (100% coberto) do app.
    coverage: {
      ...coverageBase(),
      // `src/db` is proven against the local stack (`vitest.db.config.ts` and the
      // pgTAP suite), not by this one: counting it here would dilute the ratchet.
      exclude: [...coverageBase().exclude, 'src/db/**'],
      thresholds: {
        statements: 80.49,
        branches: 75.95,
        functions: 76.76,
        lines: 81.85,
        autoUpdate: true,
      },
    },
  },
})

# imovil

Portal de imóveis: um app Next.js na raiz do repo, com Supabase (Postgres, Auth e Storage). Sem workspaces nem turbo.

## Layout

| Caminho                                   | Papel                                                                    |
| ----------------------------------------- | ------------------------------------------------------------------------ |
| `src/app`, `src/components`, `src/hooks`… | App Next.js (App Router)                                                 |
| `src/db`                                  | Queries do Data API, tipos gerados do banco (`@/db`)                     |
| `src/shared`                              | Tipos de domínio + schemas zod (`@/shared`), usados por `src/db` e o app |
| `supabase/migrations/`                    | Migrations versionadas (SQL)                                             |
| `supabase/tests/database/`                | pgTAP: matriz de acesso (RLS + grants) por role                          |
| `scripts/`                                | `local-env.ts`, `seed.ts`                                                |
| `e2e/`, `src/**/_e2e/`, `_smoke/`         | Playwright (fixtures, specs E2E, smoke pós-deploy)                       |
| `supabase/config.toml`                    | Config do stack local (Docker)                                           |

## Regras invioláveis

1. **Next.js: leia a doc local antes de codar.** `node_modules/next/dist/docs/` é a fonte de verdade; o conhecimento de treino está defasado.
2. **pnpm apenas.** Nunca `npm`/`yarn`/`bun`.
3. **Aliases.** `@/...` pra tudo em `src/` (`@/db`, `@/shared`, `@/lib/...`), `@e2e/*` pra `e2e/`. Nunca `../../`.
4. **Codebase em inglês.** Identificadores, comentários, mensagens de erro, logs, nomes de eventos.
5. **ESLint: nunca desabilitar.** Sem `eslint-disable*`. Dívida antiga vive no `eslint-suppressions.json` (catraca: violação nova falha).
6. **Tipagem sem escape hatches.** Sem `any`, `as any`, `as unknown as X`, `@ts-ignore`.
7. **Primitivos UI vêm do `@cbrl/design`** (shadcn sobre Radix, style `radix-nova`). Não copiar componente pro app; variante que falta vai pro `@cbrl/design` no toolkit. Exceção: `src/components/ui/form.tsx` (binding do `react-hook-form`, não é primitivo visual).
8. **Sem merge sem evidência de execução real** (spec E2E, log de `pnpm test` cobrindo o caminho, ou smoke manual descrito no PR).

## Gates

```bash
pnpm format:check
pnpm lint        # next typegen + eslint
pnpm typecheck
pnpm test        # vitest (unit, com catraca de cobertura)
pnpm build
```

Ambiente local (stack Supabase via Docker): `pnpm db:start` (sobe o stack e aplica `supabase/migrations`) → `pnpm db:env` (grava `.env.local`) → `pnpm db:seed` → `pnpm dev` (porta 3003). O login Google não roda local: com `ENABLE_TEST_AUTH=true` no `.env.local`, o botão "Entrar com Google" do `pnpm dev` entra como o usuário semeado (`DEV_USER` em `src/lib/dev-user.ts`, via `/api/e2e-signin`); com a rota desligada (404) cai no Google de verdade. Studio em http://127.0.0.1:54323. Banco: `pnpm test:db` (pgTAP) e `pnpm test:integration` (queries pelo Data API); recriar do zero: `pnpm db:reset`; E2E: `pnpm test:e2e`.

## Backend (Supabase)

- **Banco pelo Data API** (ADR [`0002`](docs/adr/0002-native-data-api.md)). No app, importe via `@/lib/db` (`server-only`): leitura pública (`viewerId = null`) roda num client anônimo sem módulo de auth, depois de `connection()` (nunca dentro de prerender/prefetch, onde um `fetch` sem cache não resolve); leitura/escrita do usuário roda no client da sessão, e o `viewerId` passado precisa ser o da sessão (senão lança). As queries em `src/db/queries/*` recebem o client (`ImovilClient`, tipado por `src/db/database.types.ts`). O app não tem credencial de banco nem chave secreta. Toda escrita passa por server action (`src/app/actions/*`); o browser só usa Auth e Storage. Erros por SQLSTATE: `isUniqueViolation`/`isInsufficientPrivilege` do `@cbrl/supabase`.
- **Acesso**: RLS (`FORCE`) com policies em `auth.uid()` para `anon`/`authenticated` e **grants por coluna** (nada exposto sozinho: `auto_expose_new_tables = false`). Invariantes viram constraints nativas (`check`, `unique`, FK); `updated_at` é trigger. Tabela/coluna nova = migration com RLS + grants explícitos + casos em `supabase/tests/database/`.
- **Migrations**: SQL em `supabase/migrations/` (`supabase migration new` ou `supabase db diff -f`), depois `pnpm db:types` e commitar o tipo gerado (o CI barra drift e edição de migration aplicada).
- **Tipo ↔ schema**: mudar um tipo de `src/shared` que mapeia pra tabela (`Property` → `properties`) exige, no mesmo PR, migration nova + `pnpm db:types` + o mapeamento em `src/db/queries/properties.ts`. `camelCase` no TS, `snake_case` no Postgres; colunas `jsonb` validadas com zod na leitura; datas como ISO string, `coords` como par ou `null`. `src/shared` fica puro (só `zod`, sem lógica de negócio).
- **Auth** com `@cbrl/supabase` (sobre `@supabase/ssr`, sessão em cookie; clients `null` quando `NEXT_PUBLIC_SUPABASE_*` falta — o app degrada): `/client` no browser (Auth e Storage), `/server` no servidor; `src/proxy.ts` refresca a sessão (`updateSession`); `getServerUser()` (`@/lib/auth/server.ts`) usa `getClaims()` dentro de `readBackend`. **Nunca** confiar em `getSession()` no servidor.
- **Login (Google, redirect)**: `useGoogleSignIn` (`@/hooks`) → Google → `/auth/callback` (`authCallbackRoute`) → `next` (same-origin). O perfil (`profiles`) nasce do trigger `on_auth_user_created`. Login de teste do E2E: `/api/e2e-signin`.
- **Fotos**: bucket público `property-images`, upload direto do browser em `{userId}/…` (policies só permitem a pasta do próprio usuário).
- **Degradação**: leitura de backend no servidor passa por `readBackend` (`@cbrl/next/server`, timeout + fallback); backend fora → estado "Tentar de novo".

**Proibições:** `@/lib/db`, `@/lib/auth/server`, `@cbrl/supabase/server`, `@cbrl/log` em client components; ler/escrever tabela pelo client do browser; connection string de banco ou chave secreta do Supabase no app (a chave secreta só existe no stack local, pra E2E/seed).

## Pacotes do toolkit (não recriar no app)

Design system, ferramental e infra comum (`@cbrl/{design,env,supabase,next,log,br,tsconfig,eslint-config,prettier-config,commitlint-config,testing}`) vêm do npm (fonte: repo `kaycabral/toolkit`); mudança neles é feita lá e entra aqui por bump.

- **Logs**: `logger` do `@cbrl/log` (JSON, redação de PII), só Node. `no-console` é erro em `src/` (testes fora).
- **Next**: `next.config.ts` usa `@cbrl/next/config` (headers, CSP `report-only` → `/api/csp-report`); `/api/health` é `healthRoute`; `safeNext` do `@cbrl/next`.
- **BR**: `@cbrl/br/phone`, `@cbrl/br/money`, `@cbrl/br/postal-code`. A rota `/api/postal-code` mantém o rate limit do app.
- **UI**: `ThemeProvider`, `initials`, `WhatsappIcon`, `cn` do `@cbrl/design`.
- **Testes**: `installJsdomPolyfills` (`vitest.setup.ts`), `defineE2EConfig`/`defineSmokeConfig` (Playwright), `readLocalSupabase`/`writeEnvLocal` (`@cbrl/supabase/local`).

## Não-óbvio

- **Deploy**: Vercel (Root Directory = raiz do repo; `vercel.json` com região `gru1` e crons), Postgres/Auth/Storage no Supabase. Envs que o app lê na Vercel: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_MAPTILER_API_KEY`, flags `IMOVIL_FEATURE_*`. **Migrations em produção só pelo CI** (job `migrate-production` → `supabase db push` com token de escopo, sem senha, no merge pra `main`); ninguém roda migrate contra prod da própria máquina. Toda migration é expand → contract e imutável depois do merge (o CI barra drift e edição). Deploy do app só pelo GitHub Actions (`deploy-production` do `main.yml`, build no runner + `vercel deploy --prebuilt`; integração Git da Vercel desligada); preview só com a label `preview` no PR. Runbook em [`docs/production.md`](docs/production.md).
- **Testes**: `vitest.config.ts` (unit, jsdom; `src/db` fora da cobertura), `vitest.db.config.ts` (`src/**/*.db.test.ts`, Data API do stack local, logado como usuários de teste) e pgTAP em `supabase/tests/database/` (`pnpm test:db`).
- **Origem**: extraído do monorepo `cbrl` em 2026-11-17 com histórico; achatado de `apps/web` + `packages/{db,shared}` pra raiz em 2026-11-21.

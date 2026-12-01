# ADR 0002 — Acesso a dados pelo Data API do Supabase

- **Status**: accepted
- **Date**: 2026-12-01
- **Deciders**: kaycabral
- **Supersedes**: [ADR 0001](0001-runtime-database-role.md)

## Context

Com o ADR 0001 o app conectava no Postgres como `imovil_app`, por uma connection string com senha de longa duração (`IMOVIL_DATABASE_URL`), e repassava o usuário logado como `imovil.viewer_id` dentro de uma transação (`withViewer`). Na prática isso reimplementava, à mão, o que o Data API (PostgREST) do Supabase já faz: trocar de role por request e expor a identidade do JWT ao RLS. As migrations rodavam pelo Drizzle com a senha do `postgres` no CI.

## Decision

| Caminho                                 | Como                                                                                        | Credencial                               |
| --------------------------------------- | ------------------------------------------------------------------------------------------- | ---------------------------------------- |
| App (server components, actions, proxy) | `supabase-js` tipado (`src/db/database.types.ts`, gerado) via `@/lib/db`                    | URL + chave publicável; identidade = JWT |
| Migrations                              | SQL em `supabase/migrations/`, `supabase db push` no CI (`supabase-migrate.yml` do toolkit) | access token com escopo, role temporária |
| Seeds locais, fixtures de E2E           | `supabase-js` com a chave secreta do stack **local** (`e2e/seed.ts`, recusa host não-local) | só existe no Docker                      |

1. **Leituras e escritas como `anon` ou `authenticated`.** Leitura pública usa um client sem cookies e sem módulo de auth, sempre depois de `connection()` (o `fetch` do supabase-js não resolve dentro de prerender/partial prefetch); leitura do usuário usa o client da sessão, e `viewerDb` recusa quando o `viewerId` pedido não é o da sessão.
2. **Grants explícitos e mínimos.** Os grants padrão do Supabase para `anon`/`authenticated` são revogados; cada role recebe só as colunas que usa (ex.: o `anon` lê do `profiles` só o card do corretor; `slug`, `owner_id` e timestamps nunca são graváveis). Nada novo é exposto sozinho (`auto_expose_new_tables = false` + `ALTER DEFAULT PRIVILEGES`).
3. **RLS com `FORCE`** e policies em `auth.uid()`. `updated_at` é do banco (trigger). Exclusão de conta pela função `delete_own_account()` (`SECURITY DEFINER`, identidade do JWT, só `authenticated`).
4. **Provas**: `supabase/tests/database/*.test.sql` (pgTAP, matriz de acesso por role) e `src/db/*.db.test.ts` (queries reais pelo Data API, logado como usuários de teste).
5. **Sem Drizzle, `pg` e `@cbrl/pg`.**

## Consequences

- **Positivo**: nenhuma credencial de banco no app nem no CI; o RLS recebe a identidade do JWT verificado pelo próprio Supabase, sem contexto setado à mão; uma camada a menos (pool, SSL pinado, role de runtime).
- **Custo**: operação que precise de várias escritas atômicas vira função SQL (RPC), testada em pgTAP; o Data API limita joins às FKs declaradas e respeita `max_rows` (1000).
- **Deploy**: expand → contract. Esta mudança só adiciona; a migration seguinte remove `imovil_app` e o legado depois que o app novo estiver no ar.

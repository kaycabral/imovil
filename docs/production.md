# Produção

Runbook do ambiente de produção do imovil: o que roda onde, como mudança chega lá e o que fazer quando dá errado.

## Topologia

| Peça                    | Onde                                                                |
| ----------------------- | ------------------------------------------------------------------- |
| App (Next.js)           | Vercel, Root Directory na raiz do repo, domínio `imovil.vercel.app` |
| Postgres, Auth, Storage | Supabase, região `sa-east-1` (São Paulo)                            |
| Funções (SSR, actions)  | Vercel `gru1` (São Paulo), fixado em `vercel.json`                  |
| Login                   | Só Google (provider Google do Supabase Auth)                        |
| Migrations              | GitHub Actions, job `migrate-production` do `main.yml`              |

**Ninguém acessa o banco de produção da própria máquina.** Dev local roda inteiro no stack Supabase em Docker (`pnpm db:start`). Nenhuma credencial de banco existe fora do Supabase: o app usa só a URL e a chave publicável (Data API sob RLS), e o CI migra com um access token com escopo, sem senha ([ADR 0002](adr/0002-native-data-api.md)).

## Fluxo de uma mudança

1. PR → `pull-request.yml`: roda `checks.yml` (format, lint, typecheck, unit; contra o stack local: migrations do zero, higiene de migrations e tipos gerados, pgTAP das policies, suíte do Data API, build e E2E) e o dependency review. O ruleset da `main` exige o check `CI passed` com a branch atualizada.
2. Merge na `main` → `main.yml`: o job `provenance` confirma pela API que a árvore do commit é idêntica à do head de um PR com `CI passed` verde. Confirmado, não re-roda nada; não confirmado (push direto via bypass, PR desatualizado), roda o pipeline completo antes. Então `migrate-production` (`supabase-migrate.yml` do toolkit: `supabase db push --remote`) aplica as migrations pendentes em prod (no-op quando não há). Commit não provado → `migrate-production` **falha** em vez de ser pulado (um job pulado deixaria o deploy seguir).
3. `deploy-production` (só depois do `migrate-production`): `vercel build` no runner do GitHub e `vercel deploy --prebuilt --prod`, que sobe o artefato pronto e move o domínio (workflow `vercel-deploy.yml` do toolkit). A integração Git da Vercel está desligada (`vercel.json` → `git.deploymentEnabled: false`), então esse é o único caminho pra produção: o código novo nunca entra no ar antes do schema que ele usa.
4. **Preview** é sob demanda: `preview.yml` só deploya PR com a label `preview` (cada push depois disso redeploya; tirar a label para). Dependabot e forks nunca. A URL vem num comentário do PR. O motivo é o limite diário de deployments do plano Hobby, que os previews automáticos estouravam.

## Regras de migration

- **SQL versionado em `supabase/migrations/`**: `pnpm exec supabase migration new <nome>`, ou altere o banco local e gere o diff com `pnpm exec supabase db diff -f <nome>`. Depois `pnpm db:types` e commite `src/db/database.types.ts` (o CI barra tipo desatualizado).
- **Toda tabela nova**: RLS ligado (`FORCE`), grants explícitos por coluna para `anon`/`authenticated` (nada é exposto automaticamente) e casos novos em `supabase/tests/database/`.
- **Imutáveis depois do merge.** Errou? Nova migration corrigindo (fix forward). O CI bloqueia edição/rename/remoção.
- **Expand → contract.** Durante o deploy, a versão anterior do app roda contra o schema novo. Toda migration precisa ser compatível com o código que está no ar:
  - adicionar coluna: nullable ou com default;
  - renomear/remover coluna ou tabela: (1) PR que adiciona o novo e para de usar o antigo, (2) PR seguinte remove o antigo;
  - `NOT NULL` em coluna existente: backfill numa migration, constraint em outra.
- **Nunca `supabase db push` da própria máquina** em prod.

## Rollback

- **App**: Vercel → Deployments → deploy anterior → _Instant Rollback_. Seguro por causa do expand → contract.
- **Schema**: não há down migration. Corrige com migration nova via PR. Em incidente com perda de dado: Supabase → Database → Backups (point-in-time depende do plano).
- **Migration falhou no CI**: o `db push` aplica cada migration pendente na sua própria transação e registra em `supabase_migrations.schema_migrations`; as anteriores à que falhou ficam aplicadas, a que falhou não deixa nada pela metade. O `deploy-production` não roda, o app anterior segue no ar. Corrigir com PR e mergear.

## Configuração (uma vez)

### GitHub

- Ruleset `protect-main`: toda mudança via PR, com o check `CI passed` obrigatório e a branch atualizada (é o que permite ao `provenance` não re-rodar os checks na `main`).
- Environment `production`, restrito à branch `main`.
- Variável do repo `SUPABASE_PROJECT_REF` (`renfwouziiphqrpfleaw`).
- Secret do environment `SUPABASE_ACCESS_TOKEN`: token do Supabase com escopo só neste projeto (`database_write`, `database_pooling_config_read`, `projects_read`, `branching_production_read`), expirando em até um ano. Sem senha de banco: o CLI cria uma role de login temporária a cada run.

### Vercel

- Envs que o app lê: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (injetadas pela integração Supabase ↔ Vercel), `NEXT_PUBLIC_MAPTILER_API_KEY`, flags `IMOVIL_FEATURE_*`. As connection strings que a integração também injeta (`POSTGRES_*`) não são lidas pelo app.
- **Nunca** `ENABLE_TEST_AUTH` em Production/Preview.
- Deploy pelo GitHub Actions: environments `production` (só `main`) e `preview`, cada um com o secret `VERCEL_TOKEN` (token da conta com escopo no time; rotação em todos os apps de uma vez com `scripts/set-vercel-token.sh` do toolkit); variáveis do repo `VERCEL_ORG_ID` e `VERCEL_PROJECT_ID`.
- Deploy manual de emergência (mesmo fluxo do CI, de uma máquina logada): `vercel pull --environment=production && vercel build --prod && vercel deploy --prebuilt --prod`. Ou rode o workflow `Main` manualmente.
- Deployment Protection (Vercel Authentication) só em Preview; o domínio de produção é público.

### Supabase Auth

- Site URL: `https://imovil.vercel.app`.
- Redirect URLs: `https://imovil.vercel.app/**` e o padrão dos previews da Vercel.
- Providers: Google ligado; Email desligado.
- Google Cloud (OAuth client _Web_ de produção): origin `https://imovil.vercel.app`; redirect URI `https://<ref>.supabase.co/auth/v1/callback`.

## Migração para o Data API (uma vez, dez/2026)

Antes do primeiro `main` com `supabase/migrations/`, o histórico do Supabase CLI precisa reconhecer as migrations que o Drizzle já aplicou (senão o `db push` tentaria recriá-las):

```bash
pnpm exec supabase migration repair --status applied \
  20261117150444 20261117150449 20261128140221 20261130234829 \
  --remote=renfwouziiphqrpfleaw
```

Depois do deploy, uma migration de contract remove `imovil_app`, suas policies, `delete_viewer_account()` e o schema `drizzle`; aí se apagam `IMOVIL_DATABASE_URL` da Vercel e `POSTGRES_URL_NON_POOLING` do GitHub.

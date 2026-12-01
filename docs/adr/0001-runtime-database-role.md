# ADR 0001 — Role de runtime do banco (privilégio mínimo)

- **Status**: superseded by [ADR 0002](0002-native-data-api.md)
- **Date**: 2026-11-28
- **Deciders**: kaycabral

## Context

A integração Supabase ↔ Vercel injeta `POSTGRES_URL` com o usuário `postgres`, dono das tabelas e com `BYPASSRLS`. O app conectava por ela: uma injeção de SQL ou uma query com bug enxergava e alterava o banco inteiro, e nenhuma policy protegia esse caminho (#40).

## Decision

| Caminho                                         | Credencial                                                                  | Sujeito ao RLS |
| ----------------------------------------------- | --------------------------------------------------------------------------- | -------------- |
| App (server components, actions, proxy, health) | `IMOVIL_DATABASE_URL` como `imovil_app`                                     | sim (`FORCE`)  |
| Migrations                                      | `POSTGRES_URL_NON_POOLING` como `postgres`, só no CI (`migrate-production`) | não (dono)     |
| Seeds locais, fixtures de teste                 | `POSTGRES_URL` como `postgres` (`@/db/owner`, nunca importado pelo app)     | não (dono)     |

1. **`imovil_app`** (migration `0002_runtime_role`): criada `NOLOGIN`, sem ser dona, sem `BYPASSRLS`. Lê `changelog`; lê `profiles` e atualiza só `phone`, `creci`, `updated_at`; lê e insere `properties` e atualiza só as colunas editáveis. Sem `DELETE` nem `TRUNCATE`.
2. **RLS com `FORCE`** em `profiles`, `properties` e `changelog`. O usuário logado vai como `imovil.viewer_id`, local à transação (`withViewer`), sempre vindo da sessão verificada. Anúncio publicado é público; rascunho e pausado só para o dono; o perfil só para o próprio usuário ou como card de corretor com anúncio publicado.
3. **Senha da role** fica fora das migrations: definida uma vez pelo dono do projeto e guardada só na Vercel.
4. **Chave secreta do Supabase**: não é usada em runtime.

## Consequences

- **Positivo**: nenhum caminho de runtime conecta como dono; o isolamento entre corretores é recusado pelo banco, provado em `src/db/runtime-role.pg.test.ts`.
- **Custo**: query nova que dependa do usuário precisa rodar dentro de `withViewer`; coluna nova editável exige `GRANT UPDATE` na migration.
- **Deploy**: `IMOVIL_DATABASE_URL` precisa existir na Vercel antes do primeiro deploy com esta mudança.

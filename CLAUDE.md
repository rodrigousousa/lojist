# Lojist — instruções para o desenvolvimento

- Idioma: interface, documentação e commits em português do Brasil.
- Monorepo pnpm: `apps/api` (NestJS + Prisma), `apps/web` (Next.js), `packages/shared` (regras e schemas compartilhados).
- Dados de concessionária sempre via `TenantPrisma` (isolamento por empresa). Toda operação sensível registra auditoria.
- Integrações externas: nunca simular dados; quando indisponíveis, informar e permitir continuar manualmente.

## Página de apresentação (obrigatório)

A página comercial em `/` (`apps/web/src/components/landing/`) deve refletir o produto real.
**Sempre que uma funcionalidade relevante for entregue, atualize `landing-content.ts`** na mesma entrega:
inclua o recurso em `FEATURES`/`HIGHLIGHTS`/`CYCLE` e retire-o de `COMING_SOON`. Não anuncie o que não existe.

## Verificação antes de concluir

- `pnpm -r typecheck`
- `pnpm --filter @lojist/shared test` e `pnpm --filter @lojist/api test` (exige PostgreSQL; banco `lojist_test`)
- `pnpm --filter @lojist/web build`

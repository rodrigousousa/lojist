# Lojist

Plataforma SaaS de gestão para lojas e concessionárias de veículos usados e seminovos, desenvolvida pela **Ralyze Tech Ltda.**

O diferencial do produto é a **avaliação inteligente de compra**: identificação do veículo por placa, consulta à tabela FIPE e verificação automática contra a **política de compra** definida pelo proprietário de cada loja.

## Situação atual

| Módulo | Situação |
|---|---|
| Fundação, autenticação e multiempresa | ✅ Entregue |
| Empresas, usuários, funções e permissões, filiais | ✅ Entregue |
| Plataforma (Super Admin): planos, empresas, assinatura | ✅ Entregue (sem cobrança automática) |
| Avaliação de veículos (placa por foto/digitação, FIPE, política) | ✅ Entregue (dados do veículo pela placa aguardam fornecedor) |
| Política de compra versionada | ✅ Entregue |
| Estoque (filtros, fotos, histórico, transferência) | ✅ Entregue |
| Compra integrada (avaliação → estoque → conta a pagar) | ✅ Entregue |
| Vendas (proposta, troca, financiamento, conclusão, cancelamento) | ✅ Entregue |
| Financeiro (contas, parcelas, baixa, fluxo de caixa) | ✅ Entregue |
| Comissões (regras, cálculo automático, pagamento) | ✅ Entregue |
| CRM e funil de vendas (leads, interações, agenda, conversão) | ✅ Entregue |
| Clientes | ✅ Entregue |
| Dashboard | ✅ Vendas, lucro, contas, ranking, estoque e avaliações |
| Auditoria | ✅ Entregue |
| Documentos/contratos, ordens de serviço, WhatsApp integrado | ⏳ Próximas etapas |
| Aplicativo mobile (Expo) | ⏳ Web já é responsiva; API pronta para mobile |

Detalhes em [`docs/ROADMAP.md`](docs/ROADMAP.md).

## Estrutura

```
apps/
  api/        NestJS + Prisma + PostgreSQL (API REST documentada em /api/docs)
  web/        Next.js 15 + React 19 + Tailwind CSS 4
packages/
  shared/     Regras e tipos compartilhados: permissões, cálculo da política,
              schemas de validação (Zod), placas e moeda
docs/         Arquitetura, integrações, segurança e roadmap
```

## Como rodar localmente

Pré-requisitos: Node.js 22, pnpm 10 e PostgreSQL 16 (ou Docker).

```bash
pnpm install
docker compose up -d                 # PostgreSQL (ou use um local)

cp apps/api/.env.example apps/api/.env   # ajuste segredos e DATABASE_URL
cp apps/web/.env.example apps/web/.env

pnpm --filter @lojist/shared build
pnpm --filter @lojist/api prisma:deploy  # aplica as migrações
SEED_DEMO=true pnpm db:seed              # planos, Super Admin e loja de demonstração

pnpm dev:api    # http://localhost:4000/api  (Swagger em /api/docs)
pnpm dev:web    # http://localhost:3000
```

Acessos criados pelo seed:

- **Super Admin da plataforma**: `SEED_SUPERADMIN_EMAIL` / `SEED_SUPERADMIN_PASSWORD` do `.env`.
- **Loja de demonstração** (somente com `SEED_DEMO=true`): `admin@`, `gerente@`, `vendedor@` e `financeiro@demo.lojist.app`, senha `Demo@12345`. Os veículos de demonstração não têm valor FIPE.

## Testes

```bash
pnpm --filter @lojist/shared test   # regras de negócio (política de compra, placas, moeda)
pnpm --filter @lojist/api test      # unitários + e2e (exige PostgreSQL; usa o banco lojist_test)
```

Os testes e2e cobrem isolamento entre empresas, permissões e anti-escalada de privilégio, versionamento da política, conversão de avaliação em estoque, bloqueio por assinatura e rotação de sessão. O banco de teste é definido por `TEST_DATABASE_URL` (padrão `postgresql://lojist:lojist@localhost:5432/lojist_test`).

## Publicar (gratuito)

Passo a passo para colocar no ar com Neon (banco), Render (API) e Vercel (site): [`docs/PUBLICAR.md`](docs/PUBLICAR.md).

## Documentação

- [Arquitetura](docs/ARQUITETURA.md)
- [Integrações externas](docs/INTEGRACOES.md)
- [Segurança e LGPD](docs/SEGURANCA.md)
- [Roadmap](docs/ROADMAP.md)

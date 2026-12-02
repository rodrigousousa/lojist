# Arquitetura

## Visão geral

Monólito modular em TypeScript, sem microsserviços na primeira versão:

- **API** (`apps/api`): NestJS, Prisma ORM, PostgreSQL. Um módulo Nest por domínio (`auth`, `platform`, `users`, `roles`, `branches`, `policy`, `evaluations`, `vehicles`, `integrations`, `dashboard`, `audit`).
- **Web** (`apps/web`): Next.js (App Router), consumindo a API pelo mesmo domínio (`/api/*` é repassado à API pelo Next.js), o que permite cookie de sessão `httpOnly` + `SameSite=Strict`.
- **Shared** (`packages/shared`): regras puras reutilizadas por API, web e futuramente mobile — o cálculo da política de compra é **o mesmo código** no servidor (resultado gravado) e na tela (resultado ao vivo).

## Multi-tenancy

Modelo de banco compartilhado com coluna `companyId` em todas as tabelas de dados de concessionária.

O isolamento é aplicado em três camadas:

1. **Contexto da requisição**: o `AuthGuard` identifica o usuário a cada requisição e grava-o num `AsyncLocalStorage` (`RequestContext`).
2. **TenantPrisma** (`apps/api/src/prisma/tenant-prisma.service.ts`): extensão do Prisma que, para todos os modelos de tenant, injeta `companyId` no filtro de leituras, atualizações e exclusões, preenche `companyId` nas criações e **rejeita** gravações com `companyId` de outra empresa. Os serviços de negócio usam apenas esse cliente.
3. **Testes e2e** que tentam ler, alterar e referenciar dados de outra empresa (`apps/api/test/app.e2e-spec.ts`).

O cliente Prisma sem filtro (`PrismaService`) fica restrito a autenticação, provisionamento de empresas e área da plataforma.

Evolução prevista: Row-Level Security no PostgreSQL como defesa adicional.

## Plataforma × concessionária

- `User.platformRole = SUPER_ADMIN` e `companyId = null`: equipe Ralyze Tech. Acessa apenas rotas `@PlatformOnly()` (`/api/platform/*`).
- Usuários de concessionária têm `companyId` e uma função (`Role`). Não acessam rotas da plataforma, e o Super Admin não acessa rotas de concessionária.

## Permissões

- Catálogo único em `packages/shared/src/permissions.ts` (`modulo.acao`).
- Cada empresa recebe as funções padrão Administrador, Gerente, Vendedor e Financeiro e pode criar funções próprias.
- A função **Administrador** sempre tem todas as permissões (calculado em tempo de execução) e não é editável.
- Regras anti-escalada: ninguém concede permissões que não possui; somente o Administrador concede `policy.manage` ou a função Administrador; a empresa sempre mantém ao menos um Administrador ativo.
- Escopo por filial: usuários podem ter acesso a todas ou a filiais específicas; estoque e avaliações respeitam esse escopo.

## Política de compra

- Tabela `PurchasePolicy` **versionada**: cada alteração cria uma nova versão; a anterior é marcada como substituída. Um índice único parcial garante uma única política vigente por empresa e um trigger impede a exclusão de políticas.
- Cada `VehicleEvaluation` grava uma **fotografia** da regra vigente (versão, tipo, desconto) e o preço máximo calculado. Atualizações posteriores da negociação continuam usando essa fotografia.
- Fórmulas (`packages/shared/src/policy.ts`):
  - Margem fixa: `preço máximo = FIPE − desconto mínimo`
  - Margem percentual: `preço máximo = FIPE × (1 − percentual)`, arredondado para baixo.
- Valores em centavos (inteiros) e percentuais em pontos-base, sem ponto flutuante.

## Assinaturas

`Company.status`: `TRIAL`, `ACTIVE`, `PAST_DUE`, `SUSPENDED`, `CANCELED`. Teste vencido, suspensão ou cancelamento bloqueiam as rotas da concessionária (HTTP 402, código `SUBSCRIPTION_INACTIVE`), preservando os dados. Limites de usuários e filiais vêm do plano. A integração com um gateway de cobrança está no roadmap.

## Autenticação

- Access token JWT de curta duração (15 min), mantido só em memória no navegador.
- Refresh token aleatório, armazenado apenas como hash, com **rotação** a cada uso e revogação da família inteira se um token antigo for reutilizado.
- Web: refresh token em cookie `httpOnly`, `SameSite=Strict`, restrito a `/api/auth`. Mobile: enviado no corpo quando o cliente envia `x-client-type: mobile`.
- Bloqueio temporário após 5 senhas incorretas, rate limit no login, bcrypt (custo 12).
- O usuário é recarregado do banco a cada requisição: desativação e mudança de permissão valem imediatamente.

## Ambientes

Configuração por variáveis de ambiente (`apps/api/.env.example`, `apps/web/.env.example`). Recomendação para produção: PostgreSQL gerenciado com backups automáticos e PITR, armazenamento S3 compatível para fotos, monitoramento de erros (ex.: Sentry) e ambientes separados de desenvolvimento, homologação e produção.

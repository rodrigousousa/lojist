import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from './prisma.service';
import { RequestContext } from '../common/request-context';

/** Modelos que pertencem a uma concessionária e possuem coluna companyId. */
export const TENANT_MODELS = new Set<string>([
  'Branch',
  'Role',
  'User',
  'UserBranch',
  'AuditLog',
  'PurchasePolicy',
  'PlateLookup',
  'VehicleEvaluation',
  'Vehicle',
  'VehiclePhoto',
  'VehicleEvent',
  'Customer',
  'Sale',
  'SalePayment',
  'FinancialCategory',
  'FinancialEntry',
  'CommissionRule',
  'Commission',
  'Lead',
  'LeadInteraction',
]);

const WHERE_OPS = new Set([
  'findUnique',
  'findUniqueOrThrow',
  'findFirst',
  'findFirstOrThrow',
  'findMany',
  'count',
  'aggregate',
  'groupBy',
  'update',
  'updateMany',
  'delete',
  'deleteMany',
  'upsert',
]);

export class TenantIsolationError extends Error {}

function assertSameTenant(data: unknown, companyId: string) {
  if (data && typeof data === 'object' && 'companyId' in data) {
    const value = (data as { companyId?: unknown }).companyId;
    if (value !== undefined && value !== companyId) {
      throw new TenantIsolationError('Tentativa de gravar dados em outra empresa.');
    }
  }
}

/**
 * Cria um cliente Prisma que aplica o isolamento por empresa em TODAS as
 * consultas dos modelos de tenant:
 *  - leituras, atualizações e exclusões recebem `companyId` no filtro;
 *  - criações recebem `companyId` e rejeitam valores de outra empresa.
 *
 * Escritas aninhadas (nested writes) precisam informar companyId
 * explicitamente — o schema exige o campo, e o valor é validado aqui.
 */
export function createTenantClient(base: PrismaService, getCompanyId: () => string) {
  return base.$extends({
    name: 'tenant-isolation',
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          if (!model || !TENANT_MODELS.has(model)) return query(args);
          const companyId = getCompanyId();
          const a = (args ?? {}) as Record<string, any>;

          if (WHERE_OPS.has(operation)) {
            a.where = { ...(a.where ?? {}), companyId };
          }
          if (operation === 'create') {
            assertSameTenant(a.data, companyId);
            a.data = { ...a.data, companyId };
          }
          if (operation === 'createMany' || operation === 'createManyAndReturn') {
            const rows = Array.isArray(a.data) ? a.data : [a.data];
            rows.forEach((r: unknown) => assertSameTenant(r, companyId));
            a.data = rows.map((r: object) => ({ ...r, companyId }));
          }
          if (operation === 'upsert') {
            assertSameTenant(a.create, companyId);
            a.create = { ...a.create, companyId };
          }
          if (operation === 'update' || operation === 'updateMany' || operation === 'upsert') {
            const data = operation === 'upsert' ? a.update : a.data;
            assertSameTenant(data, companyId);
          }
          return query(a);
        },
      },
    },
  });
}

export type TenantClient = ReturnType<typeof createTenantClient>;

/**
 * Cliente Prisma com isolamento por empresa baseado no usuário autenticado
 * da requisição atual. É o acesso a dados padrão de todos os módulos de
 * concessionária.
 */
@Injectable()
export class TenantPrisma {
  readonly client: TenantClient;

  constructor(private readonly base: PrismaService) {
    this.client = createTenantClient(base, () => RequestContext.companyId());
  }

  /** Transação interativa com o mesmo isolamento por empresa. */
  transaction<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return this.client.$transaction(fn as any) as Promise<T>;
  }
}

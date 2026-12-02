import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { CommissionRuleDto, PERMISSIONS, commissionListQuerySchema, computeCommission } from '@lojist/shared';
import { TenantPrisma } from '../prisma/tenant-prisma.service';
import { AuditService } from '../common/audit.service';
import { AuthenticatedUser } from '../common/request-context';
import { paginate } from '../common/pagination';
import { FinanceService } from '../finance/finance.service';

type Tx = Prisma.TransactionClient;

/** Vencimento padrão da comissão: dia 5 do mês seguinte à venda. */
export function commissionDueDate(soldAt: Date) {
  return new Date(Date.UTC(soldAt.getUTCFullYear(), soldAt.getUTCMonth() + 1, 5, 12));
}

@Injectable()
export class CommissionsService {
  constructor(
    private readonly tenant: TenantPrisma,
    private readonly audit: AuditService,
    private readonly finance: FinanceService,
  ) {}

  private get db() {
    return this.tenant.client;
  }

  async rules() {
    const rules = await this.db.commissionRule.findMany({ orderBy: { createdAt: 'asc' } });
    const userIds = rules.map((r) => r.userId).filter((x): x is string => !!x);
    const users = userIds.length ? await this.db.user.findMany({ where: { id: { in: userIds } }, select: { id: true, name: true } }) : [];
    return {
      default: rules.find((r) => !r.userId) ?? null,
      overrides: rules.filter((r) => r.userId).map((r) => ({ ...r, userName: users.find((u) => u.id === r.userId)?.name ?? '—' })),
    };
  }

  async upsertRule(user: AuthenticatedUser, input: CommissionRuleDto) {
    if (input.userId && !(await this.db.user.count({ where: { id: input.userId } }))) throw new BadRequestException('Usuário inválido.');
    const data = {
      type: input.type,
      valueBps: input.type === 'FIXED' ? null : input.valueBps!,
      valueCents: input.type === 'FIXED' ? input.valueCents! : null,
      updatedById: user.id,
    };
    return this.tenant.transaction(async (tx) => {
      const existing = await tx.commissionRule.findFirst({ where: { userId: input.userId ?? null } });
      const rule = existing
        ? await tx.commissionRule.update({ where: { id: existing.id }, data })
        : await tx.commissionRule.create({ data: { ...data, companyId: user.companyId!, userId: input.userId ?? null } });
      await this.audit.log(
        { action: 'commission.rule_changed', entity: 'CommissionRule', entityId: rule.id, before: existing ? { type: existing.type, valueBps: existing.valueBps, valueCents: existing.valueCents } : null, after: { userId: input.userId ?? null, ...data } },
        tx,
      );
      return rule;
    });
  }

  async removeOverride(user: AuthenticatedUser, userId: string) {
    const rule = await this.db.commissionRule.findFirst({ where: { userId } });
    if (!rule) throw new NotFoundException('Regra não encontrada.');
    await this.db.commissionRule.delete({ where: { id: rule.id } });
    await this.audit.log({ action: 'commission.rule_removed', entity: 'CommissionRule', entityId: rule.id, before: { userId, type: rule.type, valueBps: rule.valueBps, valueCents: rule.valueCents } });
  }

  /** Regra aplicável ao vendedor: a específica dele, senão a padrão da loja. */
  async ruleFor(tx: Tx, userId: string) {
    return (await tx.commissionRule.findFirst({ where: { userId } })) ?? (await tx.commissionRule.findFirst({ where: { userId: null } }));
  }

  /**
   * Gera a comissão da venda concluída e a conta a pagar correspondente.
   * Sem regra configurada ou com valor zero, nada é gerado.
   */
  async createForSale(
    tx: Tx,
    actor: AuthenticatedUser,
    sale: { id: string; number: number; branchId: string; sellerId: string; sellerName: string; priceCents: number; completedAt: Date },
    figures: { acquisitionCents: number | null; expensesCents: number },
  ) {
    const rule = await this.ruleFor(tx, sale.sellerId);
    if (!rule) return null;
    const { baseCents, amountCents } = computeCommission(rule, { priceCents: sale.priceCents, ...figures });
    if (amountCents <= 0) return null;
    const [entry] = await this.finance.createEntries(tx, actor, {
      type: 'PAYABLE',
      categoryKey: 'commission',
      description: `Comissão venda nº ${sale.number} — ${sale.sellerName}`,
      amountCents,
      dueDate: commissionDueDate(sale.completedAt),
      branchId: sale.branchId,
      counterparty: sale.sellerName,
      saleId: sale.id,
    });
    return tx.commission.create({
      data: {
        companyId: actor.companyId!,
        saleId: sale.id,
        userId: sale.sellerId,
        userName: sale.sellerName,
        type: rule.type,
        valueBps: rule.valueBps,
        valueCents: rule.valueCents,
        baseCents,
        amountCents,
        financialEntryId: entry.id,
      },
    });
  }

  async list(user: AuthenticatedUser, q: z.infer<typeof commissionListQuerySchema>) {
    const seeAll = user.permissions.includes(PERMISSIONS.COMMISSIONS_VIEW_ALL);
    const where: Prisma.CommissionWhereInput = {
      userId: seeAll ? q.userId : user.id,
      status: q.status,
      createdAt: q.from || q.to ? { gte: q.from, lte: q.to } : undefined,
    };
    const [items, total, byStatus] = await Promise.all([
      this.db.commission.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        ...paginate(q.page, q.pageSize),
        include: {
          sale: { select: { id: true, number: true, priceCents: true, completedAt: true, vehicle: { select: { brand: true, model: true, plate: true } } } },
          financialEntry: { select: { id: true, dueDate: true, status: true } },
        },
      }),
      this.db.commission.count({ where }),
      this.db.commission.groupBy({ by: ['status'], where, _sum: { amountCents: true } }),
    ]);
    const sum = (s: string) => byStatus.find((b) => b.status === s)?._sum.amountCents ?? 0;
    return { items, total, page: q.page, pageSize: q.pageSize, totals: { pendingCents: sum('PENDING'), paidCents: sum('PAID') } };
  }
}

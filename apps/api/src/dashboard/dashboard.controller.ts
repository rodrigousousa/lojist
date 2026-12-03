import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '@lojist/shared';
import { CurrentUser, RequirePermissions } from '../common/decorators';
import { AuthenticatedUser } from '../common/request-context';
import { TenantPrisma } from '../prisma/tenant-prisma.service';
import { branchFilter } from '../common/branch-scope';
import { FinanceService } from '../finance/finance.service';
import { LeadsService } from '../leads/leads.service';

const IN_STOCK = ['NEGOTIATING', 'AWAITING_DOCUMENTS', 'PREPARING', 'AVAILABLE', 'RESERVED'] as const;

/**
 * Indicadores iniciais. Vendas, leads e financeiro serão incluídos quando os
 * respectivos módulos forem entregues. Valores de custo só aparecem para
 * quem possui permissão de ver custos.
 */
@ApiTags('Dashboard')
@ApiBearerAuth()
@Controller('dashboard')
export class DashboardController {
  constructor(
    private readonly tenant: TenantPrisma,
    private readonly finance: FinanceService,
    private readonly leads: LeadsService,
  ) {}

  @RequirePermissions(PERMISSIONS.DASHBOARD_VIEW)
  @Get('summary')
  async summary(@CurrentUser() user: AuthenticatedUser) {
    const db = this.tenant.client;
    const scope = branchFilter(user);
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);
    const seeCosts = user.permissions.includes(PERMISSIONS.INVENTORY_VIEW_COSTS);
    const seeAllEvaluations = user.permissions.includes(PERMISSIONS.EVALUATIONS_VIEW_ALL);
    const evalScope = seeAllEvaluations ? {} : { userId: user.id };

    const seeAllSales = user.permissions.includes(PERMISSIONS.SALES_VIEW_ALL);
    const saleScope = { ...scope, status: 'COMPLETED' as const, ...(seeAllSales ? {} : { sellerId: user.id }) };
    const sixMonthsAgo = new Date(monthStart);
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);

    const [byStatus, stockValue, soldThisMonth, evalByResult, evalThisMonth, recent, salesMonth, salesSeries, ranking] = await Promise.all([
      db.vehicle.groupBy({ by: ['status'], where: scope, _count: true }),
      db.vehicle.aggregate({ where: { ...scope, status: { in: [...IN_STOCK] } }, _sum: { listPriceCents: true, acquisitionCents: true, fipeValueCents: true } }),
      db.sale.count({ where: { ...saleScope, completedAt: { gte: monthStart } } }),
      db.vehicleEvaluation.groupBy({ by: ['result'], where: evalScope, _count: true }),
      db.vehicleEvaluation.count({ where: { ...evalScope, createdAt: { gte: monthStart } } }),
      db.vehicleEvaluation.findMany({
        where: evalScope,
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: { id: true, plate: true, brand: true, model: true, result: true, createdAt: true, userName: true, fipeValueCents: true, negotiatedPriceCents: true, askingPriceCents: true },
      }),
      db.sale.aggregate({ where: { ...saleScope, completedAt: { gte: monthStart } }, _sum: { priceCents: true, grossProfitCents: true } }),
      db.sale.findMany({ where: { ...saleScope, completedAt: { gte: sixMonthsAgo } }, select: { completedAt: true, priceCents: true, grossProfitCents: true } }),
      seeAllSales
        ? db.sale.groupBy({ by: ['sellerId', 'sellerName'], where: { ...saleScope, completedAt: { gte: monthStart } }, _count: true, _sum: { priceCents: true }, orderBy: { _sum: { priceCents: 'desc' } }, take: 10 })
        : Promise.resolve([]),
    ]);
    const months: { month: string; count: number; revenueCents: number; grossProfitCents: number | null }[] = [];
    for (let i = 0; i < 6; i++) {
      const d = new Date(sixMonthsAgo);
      d.setMonth(d.getMonth() + i);
      months.push({ month: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, count: 0, revenueCents: 0, grossProfitCents: seeCosts ? 0 : null });
    }
    for (const s of salesSeries) {
      const k = `${s.completedAt!.getFullYear()}-${String(s.completedAt!.getMonth() + 1).padStart(2, '0')}`;
      const m = months.find((x) => x.month === k);
      if (!m) continue;
      m.count += 1;
      m.revenueCents += s.priceCents;
      if (m.grossProfitCents !== null) m.grossProfitCents += s.grossProfitCents ?? 0;
    }
    const finance = user.permissions.includes(PERMISSIONS.FINANCE_VIEW) ? await this.finance.summary(user) : null;
    const crm = user.permissions.includes(PERMISSIONS.CRM_ACCESS) ? await this.leads.metrics(user) : null;
    const statusCount = Object.fromEntries(byStatus.map((s) => [s.status, s._count]));
    const evalCount = Object.fromEntries(evalByResult.map((r) => [r.result, r._count]));
    return {
      inventory: {
        inStock: IN_STOCK.reduce((n, s) => n + (statusCount[s] ?? 0), 0),
        available: statusCount.AVAILABLE ?? 0,
        byStatus: statusCount,
        listValueCents: stockValue._sum.listPriceCents ?? 0,
        fipeValueCents: stockValue._sum.fipeValueCents ?? 0,
        acquisitionValueCents: seeCosts ? (stockValue._sum.acquisitionCents ?? 0) : null,
        soldThisMonth,
      },
      sales: {
        scope: seeAllSales ? 'all' : 'own',
        thisMonth: { count: soldThisMonth, revenueCents: salesMonth._sum.priceCents ?? 0, grossProfitCents: seeCosts ? (salesMonth._sum.grossProfitCents ?? 0) : null },
        months,
        ranking: ranking.map((r) => ({ sellerId: r.sellerId, sellerName: r.sellerName, count: r._count, revenueCents: r._sum.priceCents ?? 0 })),
      },
      finance,
      crm,
      evaluations: {
        total: Object.values(evalCount).reduce((a, b) => a + b, 0),
        thisMonth: evalThisMonth,
        withinPolicy: evalCount.WITHIN_POLICY ?? 0,
        outsidePolicy: evalCount.OUTSIDE_POLICY ?? 0,
        pending: evalCount.PENDING ?? 0,
        recent,
      },
    };
  }
}

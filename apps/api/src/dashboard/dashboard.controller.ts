import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '@lojist/shared';
import { CurrentUser, RequirePermissions } from '../common/decorators';
import { AuthenticatedUser } from '../common/request-context';
import { TenantPrisma } from '../prisma/tenant-prisma.service';
import { branchFilter } from '../common/branch-scope';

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
  constructor(private readonly tenant: TenantPrisma) {}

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

    const [byStatus, stockValue, soldThisMonth, evalByResult, evalThisMonth, recent] = await Promise.all([
      db.vehicle.groupBy({ by: ['status'], where: scope, _count: true }),
      db.vehicle.aggregate({ where: { ...scope, status: { in: [...IN_STOCK] } }, _sum: { listPriceCents: true, acquisitionCents: true, fipeValueCents: true } }),
      db.vehicleEvent.count({ where: { type: 'status_change', createdAt: { gte: monthStart }, data: { path: ['to'], equals: 'SOLD' }, vehicle: scope } }),
      db.vehicleEvaluation.groupBy({ by: ['result'], where: evalScope, _count: true }),
      db.vehicleEvaluation.count({ where: { ...evalScope, createdAt: { gte: monthStart } } }),
      db.vehicleEvaluation.findMany({
        where: evalScope,
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: { id: true, plate: true, brand: true, model: true, result: true, createdAt: true, userName: true, fipeValueCents: true, negotiatedPriceCents: true, askingPriceCents: true },
      }),
    ]);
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

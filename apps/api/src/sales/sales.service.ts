import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { PERMISSIONS, SaleInput, grossProfit, saleListQuerySchema } from '@lojist/shared';
import { TenantPrisma } from '../prisma/tenant-prisma.service';
import { AuditService } from '../common/audit.service';
import { AuthenticatedUser } from '../common/request-context';
import { branchFilter } from '../common/branch-scope';
import { paginate } from '../common/pagination';
import { FinanceService, startOfToday } from '../finance/finance.service';
import { CommissionsService } from '../commissions/commissions.service';
import { EvaluationsService } from '../evaluations/evaluations.service';
import { LeadsService } from '../leads/leads.service';

type ListQuery = z.infer<typeof saleListQuerySchema>;

const UNAVAILABLE = ['SOLD', 'WRITTEN_OFF'];

/**
 * Venda de veículos: proposta → conclusão → (eventual) cancelamento.
 *
 * Ao concluir, numa única transação:
 *  - veículos de troca entram no estoque a partir das suas avaliações;
 *  - cada forma de pagamento gera contas a receber (com parcelas);
 *  - o veículo é marcado como vendido e o lucro bruto é registrado;
 *  - a comissão do vendedor é calculada e gera a conta a pagar;
 *  - outras propostas abertas do mesmo veículo são encerradas.
 */
@Injectable()
export class SalesService {
  constructor(
    private readonly tenant: TenantPrisma,
    private readonly audit: AuditService,
    private readonly finance: FinanceService,
    private readonly commissions: CommissionsService,
    private readonly evaluations: EvaluationsService,
    private readonly leads: LeadsService,
  ) {}

  private get db() {
    return this.tenant.client;
  }

  private visibility(user: AuthenticatedUser): Prisma.SaleWhereInput {
    const branch = branchFilter(user) as Prisma.SaleWhereInput;
    if (user.permissions.includes(PERMISSIONS.SALES_VIEW_ALL)) return branch;
    return { ...branch, OR: [{ sellerId: user.id }, { createdById: user.id }] };
  }

  private async findVisible(user: AuthenticatedUser, id: string) {
    const sale = await this.db.sale.findFirst({ where: { AND: [{ id }, this.visibility(user)] }, include: { payments: true, vehicle: true, customer: true } });
    if (!sale) throw new NotFoundException('Venda não encontrada.');
    return sale;
  }

  private async validate(user: AuthenticatedUser, input: SaleInput, currentSaleId?: string) {
    const vehicle = await this.db.vehicle.findFirst({ where: { id: input.vehicleId, ...branchFilter(user) } });
    if (!vehicle) throw new BadRequestException('Veículo inválido.');
    if (UNAVAILABLE.includes(vehicle.status)) throw new BadRequestException('Este veículo não está disponível para venda.');
    if (input.customerId && !(await this.db.customer.count({ where: { id: input.customerId } }))) throw new BadRequestException('Cliente inválido.');

    const sellerId = input.sellerId ?? user.id;
    if (sellerId !== user.id && !user.permissions.includes(PERMISSIONS.SALES_VIEW_ALL)) {
      throw new ForbiddenException('Você só pode registrar vendas em seu próprio nome.');
    }
    const seller = await this.db.user.findFirst({ where: { id: sellerId, isActive: true }, select: { id: true, name: true } });
    if (!seller) throw new BadRequestException('Vendedor inválido.');

    const tradeIns = input.payments.filter((p) => p.method === 'TRADE_IN');
    const ids = tradeIns.map((p) => p.tradeInEvaluationId!);
    if (new Set(ids).size !== ids.length) throw new BadRequestException('A mesma avaliação foi usada duas vezes como troca.');
    for (const evaluationId of ids) {
      const ev = await this.db.vehicleEvaluation.findFirst({ where: { id: evaluationId } });
      if (!ev) throw new BadRequestException('Avaliação do veículo de troca não encontrada.');
      if (ev.vehicleId) throw new BadRequestException('O veículo de troca já está no estoque.');
      if (ev.result === 'PENDING') throw new BadRequestException('Conclua a avaliação do veículo de troca antes de usá-lo na venda.');
      const usedElsewhere = await this.db.salePayment.count({
        where: { tradeInEvaluationId: evaluationId, sale: { status: 'PROPOSAL', id: currentSaleId ? { not: currentSaleId } : undefined } },
      });
      if (usedElsewhere) throw new BadRequestException('Esta avaliação já está sendo usada como troca em outra proposta.');
    }
    return { vehicle, seller };
  }

  private paymentRows(companyId: string, input: SaleInput) {
    return input.payments.map((p) => ({
      companyId,
      method: p.method,
      amountCents: p.amountCents,
      dueDate: p.dueDate ?? null,
      installments: p.method === 'TRADE_IN' ? 1 : p.installments,
      received: p.method === 'TRADE_IN' ? true : p.received,
      institution: p.institution,
      notes: p.notes,
      tradeInEvaluationId: p.method === 'TRADE_IN' ? p.tradeInEvaluationId : null,
    }));
  }

  async create(user: AuthenticatedUser, input: SaleInput) {
    const lead = input.leadId ? await this.leads.assertLeadForSale(user, input.leadId) : null;
    if (lead && !input.customerId) input = { ...input, customerId: lead.customerId };
    const { vehicle, seller } = await this.validate(user, input);
    const companyId = user.companyId!;
    return this.tenant.transaction(async (tx) => {
      // Numeração sequencial por empresa (atômica).
      const { saleSeq } = await tx.company.update({ where: { id: companyId }, data: { saleSeq: { increment: 1 } }, select: { saleSeq: true } });
      const sale = await tx.sale.create({
        data: {
          companyId,
          number: saleSeq,
          branchId: vehicle.branchId,
          vehicleId: vehicle.id,
          customerId: input.customerId ?? null,
          leadId: lead?.id ?? null,
          sellerId: seller.id,
          sellerName: seller.name,
          priceCents: input.priceCents,
          notes: input.notes,
          createdById: user.id,
          createdByName: user.name,
          payments: { create: this.paymentRows(companyId, input) },
        },
      });
      if (lead) await this.leads.onSaleEvent(tx, user, lead.id, 'proposal', sale.number);
      await this.audit.log({ action: 'sale.proposal_created', entity: 'Sale', entityId: sale.id, after: { number: sale.number, vehicleId: vehicle.id, priceCents: sale.priceCents, seller: seller.name } }, tx);
      return sale;
    });
  }

  async update(user: AuthenticatedUser, id: string, input: SaleInput) {
    const current = await this.findVisible(user, id);
    if (current.status !== 'PROPOSAL') throw new BadRequestException('Somente propostas podem ser alteradas.');
    if (input.vehicleId !== current.vehicleId) throw new BadRequestException('Para trocar o veículo, crie uma nova proposta.');
    const { seller } = await this.validate(user, input, id);
    const companyId = user.companyId!;
    return this.tenant.transaction(async (tx) => {
      await tx.salePayment.deleteMany({ where: { saleId: id } });
      const sale = await tx.sale.update({
        where: { id },
        data: {
          customerId: input.customerId ?? null,
          sellerId: seller.id,
          sellerName: seller.name,
          priceCents: input.priceCents,
          notes: input.notes,
          payments: { create: this.paymentRows(companyId, input) },
        },
      });
      await this.audit.log({ action: 'sale.proposal_updated', entity: 'Sale', entityId: id, before: { priceCents: current.priceCents }, after: { priceCents: sale.priceCents, seller: seller.name } }, tx);
      return sale;
    });
  }

  async complete(user: AuthenticatedUser, id: string) {
    const sale = await this.findVisible(user, id);
    if (sale.status !== 'PROPOSAL') throw new BadRequestException('Esta venda não está em proposta.');
    if (!sale.customerId || !sale.customer) throw new BadRequestException('Informe o cliente antes de concluir a venda.');
    const paid = sale.payments.reduce((a, p) => a + p.amountCents, 0);
    if (paid !== sale.priceCents) {
      throw new BadRequestException(`A soma das formas de pagamento (${(paid / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}) precisa ser igual ao preço de venda.`);
    }
    if (UNAVAILABLE.includes(sale.vehicle.status)) throw new BadRequestException('Este veículo não está mais disponível para venda.');

    const completedAt = new Date();
    const vehicleTitle = [sale.vehicle.brand, sale.vehicle.model, sale.vehicle.plate].filter(Boolean).join(' ');
    try {
      return await this.tenant.transaction(async (tx) => {
        // 1. Veículos de troca entram no estoque
        for (const p of sale.payments.filter((x) => x.method === 'TRADE_IN')) {
          const tradeIn = await this.evaluations.convertInTx(tx, user, p.tradeInEvaluationId!, {
            branchId: sale.branchId,
            acquisitionCents: p.amountCents,
            status: 'PREPARING',
            source: 'trade_in',
            saleNumber: sale.number,
          });
          await tx.salePayment.update({ where: { id: p.id }, data: { tradeInVehicleId: tradeIn.id } });
        }

        // 2. Contas a receber por forma de pagamento
        for (const p of sale.payments.filter((x) => x.method !== 'TRADE_IN')) {
          await this.finance.createEntries(tx, user, {
            type: 'RECEIVABLE',
            categoryKey: 'vehicle_sale',
            description: `Venda nº ${sale.number} — ${vehicleTitle}`,
            amountCents: p.amountCents,
            dueDate: p.dueDate ?? startOfToday(),
            installments: p.installments,
            paid: p.received,
            paymentMethod: p.method,
            counterparty: p.method === 'FINANCING' && p.institution ? p.institution : sale.customer!.name,
            branchId: sale.branchId,
            saleId: sale.id,
            vehicleId: sale.vehicleId,
          });
        }

        // 3. Veículo vendido e margem
        const expensesCents = await this.finance.vehicleExpenses(tx, sale.vehicleId);
        const acquisitionCents = sale.vehicle.acquisitionCents;
        const profit = grossProfit({ priceCents: sale.priceCents, acquisitionCents, expensesCents });
        const { count } = await tx.vehicle.updateMany({ where: { id: sale.vehicleId, status: { notIn: UNAVAILABLE as any } }, data: { status: 'SOLD' } });
        if (count === 0) throw new ConflictException('Este veículo acabou de ser vendido em outra operação.');
        await tx.vehicleEvent.create({
          data: { companyId: user.companyId!, vehicleId: sale.vehicleId, type: 'status_change', data: { from: sale.vehicle.status, to: 'SOLD', saleNumber: sale.number }, userId: user.id, userName: user.name },
        });

        const updated = await tx.sale.update({
          where: { id },
          data: { status: 'COMPLETED', completedAt, acquisitionCents, expensesCents, grossProfitCents: acquisitionCents === null ? null : profit },
        });

        // 4. Comissão
        await this.commissions.createForSale(tx, user, { ...updated, completedAt }, { acquisitionCents, expensesCents });

        // 5. Encerra outras propostas do mesmo veículo
        await tx.sale.updateMany({
          where: { vehicleId: sale.vehicleId, status: 'PROPOSAL', id: { not: id } },
          data: { status: 'CANCELED', canceledAt: completedAt, cancelReason: `Veículo vendido na venda nº ${sale.number}.` },
        });

        if (sale.leadId) await this.leads.onSaleEvent(tx, user, sale.leadId, 'completed', sale.number);
        await this.audit.log(
          { action: 'sale.completed', entity: 'Sale', entityId: id, after: { number: sale.number, vehicleId: sale.vehicleId, priceCents: sale.priceCents, customer: sale.customer!.name, seller: sale.sellerName, grossProfitCents: updated.grossProfitCents } },
          tx,
        );
        return updated;
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictException('Este veículo já possui uma venda concluída.');
      }
      throw err;
    }
  }

  /**
   * Cancelamento. Propostas: basta cancelar. Vendas concluídas: o veículo
   * volta ao estoque, recebíveis e comissão em aberto são cancelados e os
   * veículos de troca são baixados. Valores já recebidos/pagos permanecem e
   * precisam ser estornados manualmente no financeiro.
   */
  async cancel(user: AuthenticatedUser, id: string, reason: string) {
    const sale = await this.findVisible(user, id);
    if (sale.status === 'CANCELED') throw new BadRequestException('Esta venda já está cancelada.');
    if (sale.status === 'COMPLETED' && !user.permissions.includes(PERMISSIONS.SALES_CANCEL)) {
      throw new ForbiddenException('Você não tem permissão para cancelar vendas concluídas.');
    }
    const now = new Date();

    if (sale.status === 'PROPOSAL') {
      await this.db.sale.update({ where: { id }, data: { status: 'CANCELED', canceledAt: now, cancelReason: reason } });
      await this.audit.log({ action: 'sale.proposal_canceled', entity: 'Sale', entityId: id, after: { reason } });
      return { paidEntries: 0 };
    }

    const tradeInIds = sale.payments.map((p) => p.tradeInVehicleId).filter((x): x is string => !!x);
    if (tradeInIds.length) {
      const soldTradeIns = await this.db.vehicle.count({ where: { id: { in: tradeInIds }, status: 'SOLD' } });
      if (soldTradeIns) throw new BadRequestException('Um veículo recebido na troca já foi vendido. Cancele aquela venda primeiro.');
    }

    return this.tenant.transaction(async (tx) => {
      await tx.sale.update({ where: { id }, data: { status: 'CANCELED', canceledAt: now, cancelReason: reason } });
      await tx.vehicle.update({ where: { id: sale.vehicleId }, data: { status: 'AVAILABLE' } });
      await tx.vehicleEvent.create({
        data: { companyId: user.companyId!, vehicleId: sale.vehicleId, type: 'status_change', data: { from: 'SOLD', to: 'AVAILABLE', saleNumber: sale.number, reason: 'Venda cancelada' }, userId: user.id, userName: user.name },
      });
      for (const tid of tradeInIds) {
        await tx.vehicle.update({ where: { id: tid }, data: { status: 'WRITTEN_OFF' } });
        await tx.vehicleEvent.create({
          data: { companyId: user.companyId!, vehicleId: tid, type: 'status_change', data: { to: 'WRITTEN_OFF', reason: `Troca devolvida — venda nº ${sale.number} cancelada` }, userId: user.id, userName: user.name },
        });
      }
      await tx.financialEntry.updateMany({ where: { saleId: id, status: 'OPEN' }, data: { status: 'CANCELED' } });
      await tx.commission.updateMany({ where: { saleId: id, status: 'PENDING' }, data: { status: 'CANCELED' } });
      if (sale.leadId) await this.leads.onSaleEvent(tx, user, sale.leadId, 'canceled', sale.number);
      const paidEntries = await tx.financialEntry.count({ where: { saleId: id, status: 'PAID' } });
      await this.audit.log({ action: 'sale.canceled', entity: 'Sale', entityId: id, after: { number: sale.number, reason, paidEntries } }, tx);
      return { paidEntries };
    });
  }

  async list(user: AuthenticatedUser, q: ListQuery) {
    const s = q.search?.trim();
    const where: Prisma.SaleWhereInput = {
      AND: [
        this.visibility(user),
        q.status ? { status: q.status } : {},
        q.sellerId ? { sellerId: q.sellerId } : {},
        q.from || q.to ? { createdAt: { gte: q.from, lte: q.to } } : {},
        s
          ? {
              OR: [
                { customer: { name: { contains: s, mode: 'insensitive' } } },
                { vehicle: { model: { contains: s, mode: 'insensitive' } } },
                { vehicle: { brand: { contains: s, mode: 'insensitive' } } },
                { vehicle: { plate: { contains: s.toUpperCase().replace(/[^A-Z0-9]/g, '') || s } } },
                ...(/^\d+$/.test(s) ? [{ number: Number(s) }] : []),
              ],
            }
          : {},
      ],
    };
    const [items, total] = await Promise.all([
      this.db.sale.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        ...paginate(q.page, q.pageSize),
        select: {
          id: true, number: true, status: true, priceCents: true, sellerName: true, createdAt: true, completedAt: true,
          vehicle: { select: { id: true, brand: true, model: true, yearModel: true, plate: true } },
          customer: { select: { id: true, name: true } },
        },
      }),
      this.db.sale.count({ where }),
    ]);
    return { items, total, page: q.page, pageSize: q.pageSize };
  }

  async get(user: AuthenticatedUser, id: string) {
    const sale = await this.db.sale.findFirst({
      where: { AND: [{ id }, this.visibility(user)] },
      include: {
        branch: { select: { id: true, name: true } },
        vehicle: { select: { id: true, brand: true, model: true, version: true, yearModel: true, plate: true, status: true, listPriceCents: true, acquisitionCents: true, fipeValueCents: true } },
        customer: true,
        lead: { select: { id: true, stage: true, source: true } },
        payments: { include: { tradeInVehicle: { select: { id: true, brand: true, model: true, plate: true } } } },
        financialEntries: { orderBy: [{ dueDate: 'asc' }], select: { id: true, type: true, description: true, amountCents: true, dueDate: true, status: true, paidAt: true } },
        commissions: { select: { id: true, userId: true, userName: true, type: true, valueBps: true, valueCents: true, baseCents: true, amountCents: true, status: true } },
      },
    });
    if (!sale) throw new NotFoundException('Venda não encontrada.');

    // Avaliações de troca (para exibir/editar a proposta)
    const evalIds = sale.payments.map((p) => p.tradeInEvaluationId).filter((x): x is string => !!x);
    const tradeInEvaluations = evalIds.length
      ? await this.db.vehicleEvaluation.findMany({ where: { id: { in: evalIds } }, select: { id: true, plate: true, brand: true, model: true, yearModel: true, result: true, fipeValueCents: true, negotiatedPriceCents: true, askingPriceCents: true } })
      : [];

    const seeCosts = user.permissions.includes(PERMISSIONS.INVENTORY_VIEW_COSTS);
    const seeFinance = user.permissions.includes(PERMISSIONS.FINANCE_VIEW);
    const seeAllCommissions = user.permissions.includes(PERMISSIONS.COMMISSIONS_VIEW_ALL);
    return {
      ...sale,
      vehicle: seeCosts ? sale.vehicle : { ...sale.vehicle, acquisitionCents: null },
      acquisitionCents: seeCosts ? sale.acquisitionCents : null,
      expensesCents: seeCosts ? sale.expensesCents : null,
      grossProfitCents: seeCosts ? sale.grossProfitCents : null,
      financialEntries: seeFinance ? sale.financialEntries : [],
      commissions: sale.commissions.filter((c) => seeAllCommissions || c.userId === user.id),
      tradeInEvaluations,
    };
  }

  /** Veículos disponíveis para venda e avaliações aptas a troca (para o formulário). */
  async options(user: AuthenticatedUser) {
    const [vehicles, tradeIns, sellers] = await Promise.all([
      this.db.vehicle.findMany({
        where: { ...branchFilter(user), status: { notIn: UNAVAILABLE as any } },
        orderBy: { entryDate: 'desc' },
        select: { id: true, brand: true, model: true, version: true, yearModel: true, plate: true, listPriceCents: true, status: true, branchId: true },
      }),
      this.db.vehicleEvaluation.findMany({
        where: {
          vehicleId: null,
          result: { not: 'PENDING' },
          ...(user.permissions.includes(PERMISSIONS.EVALUATIONS_VIEW_ALL) ? {} : { userId: user.id }),
        },
        orderBy: { createdAt: 'desc' },
        take: 50,
        select: { id: true, plate: true, brand: true, model: true, yearModel: true, result: true, fipeValueCents: true, negotiatedPriceCents: true, askingPriceCents: true, createdAt: true },
      }),
      user.permissions.includes(PERMISSIONS.SALES_VIEW_ALL)
        ? this.db.user.findMany({ where: { isActive: true }, select: { id: true, name: true }, orderBy: { name: 'asc' } })
        : Promise.resolve([{ id: user.id, name: user.name }]),
    ]);
    return { vehicles, tradeIns, sellers };
  }
}

import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { EntryType, PaymentMethod, Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import {
  FinancialEntryInput,
  PERMISSIONS,
  SYSTEM_FINANCIAL_CATEGORIES,
  addMonths,
  cashFlowQuerySchema,
  entryListQuerySchema,
  payEntrySchema,
  splitInstallments,
  updateFinancialEntrySchema,
} from '@lojist/shared';
import { TenantPrisma } from '../prisma/tenant-prisma.service';
import { AuditService } from '../common/audit.service';
import { AuthenticatedUser } from '../common/request-context';
import { assertBranchAccess } from '../common/branch-scope';
import { paginate } from '../common/pagination';

type Tx = Prisma.TransactionClient;
type SystemCategoryKey = (typeof SYSTEM_FINANCIAL_CATEGORIES)[number]['key'];

export interface NewEntry {
  type: EntryType;
  categoryKey?: SystemCategoryKey;
  categoryId?: string;
  description: string;
  amountCents: number;
  dueDate: Date;
  installments?: number;
  branchId?: string | null;
  counterparty?: string | null;
  costCenter?: string | null;
  vehicleId?: string | null;
  saleId?: string | null;
  notes?: string | null;
  /** Já pago/recebido no ato (somente a primeira parcela). */
  paid?: boolean;
  paymentMethod?: PaymentMethod | null;
}

export function startOfToday() {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

/**
 * Financeiro: contas a pagar e a receber, parcelamento, baixa e fluxo de caixa.
 * Também é usado pelos módulos de compra, venda e comissão para gerar os
 * lançamentos automaticamente, sempre na mesma transação da operação.
 */
@Injectable()
export class FinanceService {
  constructor(
    private readonly tenant: TenantPrisma,
    private readonly audit: AuditService,
  ) {}

  private get db() {
    return this.tenant.client;
  }

  /** Cria as categorias padrão da empresa, se ainda não existirem. */
  async ensureCategories(tx: Tx, companyId: string) {
    const existing = await tx.financialCategory.findMany({ where: { key: { not: null } }, select: { key: true } });
    const have = new Set(existing.map((c) => c.key));
    const missing = SYSTEM_FINANCIAL_CATEGORIES.filter((c) => !have.has(c.key));
    if (missing.length) {
      await tx.financialCategory.createMany({
        data: missing.map((c) => ({ companyId, key: c.key, name: c.name, type: c.type, isSystem: true })),
        skipDuplicates: true,
      });
    }
  }

  async categoryId(tx: Tx, companyId: string, key: SystemCategoryKey) {
    let cat = await tx.financialCategory.findFirst({ where: { key } });
    if (!cat) {
      await this.ensureCategories(tx, companyId);
      cat = await tx.financialCategory.findFirstOrThrow({ where: { key } });
    }
    return cat.id;
  }

  /** Cria um lançamento (ou série de parcelas mensais) dentro de uma transação. */
  async createEntries(tx: Tx, user: AuthenticatedUser, e: NewEntry) {
    const companyId = user.companyId!;
    const categoryId = e.categoryId ?? (await this.categoryId(tx, companyId, e.categoryKey!));
    const parts = splitInstallments(e.amountCents, e.installments ?? 1);
    const groupId = parts.length > 1 ? randomUUID() : null;
    const created = [];
    for (let i = 0; i < parts.length; i++) {
      // "Pago no ato" baixa apenas a primeira parcela; as demais ficam em aberto.
      const paidNow = !!e.paid && i === 0;
      created.push(
        await tx.financialEntry.create({
          data: {
            companyId,
            type: e.type,
            categoryId,
            branchId: e.branchId ?? null,
            description: parts.length > 1 ? `${e.description} (${i + 1}/${parts.length})` : e.description,
            counterparty: e.counterparty ?? null,
            costCenter: e.costCenter ?? null,
            amountCents: parts[i],
            dueDate: addMonths(e.dueDate, i),
            installmentNumber: i + 1,
            installmentTotal: parts.length,
            groupId,
            vehicleId: e.vehicleId ?? null,
            saleId: e.saleId ?? null,
            notes: e.notes ?? null,
            status: paidNow ? 'PAID' : 'OPEN',
            paidAt: paidNow ? new Date() : null,
            paidAmountCents: paidNow ? parts[i] : null,
            paymentMethod: paidNow ? (e.paymentMethod ?? null) : null,
            createdById: user.id,
            createdByName: user.name,
          },
        }),
      );
    }
    return created;
  }

  // ---------- Categorias ----------
  async listCategories(user: AuthenticatedUser) {
    await this.tenant.transaction((tx) => this.ensureCategories(tx, user.companyId!));
    return this.db.financialCategory.findMany({ where: { isActive: true }, orderBy: [{ type: 'asc' }, { name: 'asc' }] });
  }

  async createCategory(user: AuthenticatedUser, input: { name: string; type: EntryType }) {
    const cat = await this.db.financialCategory.create({ data: { companyId: user.companyId!, name: input.name, type: input.type } });
    await this.audit.log({ action: 'finance.category_created', entity: 'FinancialCategory', entityId: cat.id, after: input });
    return cat;
  }

  // ---------- Lançamentos ----------
  private branchScope(user: AuthenticatedUser): Prisma.FinancialEntryWhereInput {
    if (user.branchIds === null) return {};
    return { OR: [{ branchId: null }, { branchId: { in: user.branchIds } }] };
  }

  async list(user: AuthenticatedUser, q: z.infer<typeof entryListQuerySchema>) {
    if (q.branchId) assertBranchAccess(user, q.branchId);
    const today = startOfToday();
    const statusFilter: Prisma.FinancialEntryWhereInput =
      q.status === 'OVERDUE' ? { status: 'OPEN', dueDate: { lt: today } } : q.status ? { status: q.status } : { status: { not: 'CANCELED' } };
    const where: Prisma.FinancialEntryWhereInput = {
      AND: [
        this.branchScope(user),
        statusFilter,
        q.type ? { type: q.type } : {},
        q.categoryId ? { categoryId: q.categoryId } : {},
        q.branchId ? { branchId: q.branchId } : {},
        q.vehicleId ? { vehicleId: q.vehicleId } : {},
        q.from || q.to ? { dueDate: { gte: q.from, lte: q.to } } : {},
        q.search
          ? { OR: [{ description: { contains: q.search, mode: 'insensitive' } }, { counterparty: { contains: q.search, mode: 'insensitive' } }] }
          : {},
      ],
    };
    const [items, total, sums] = await Promise.all([
      this.db.financialEntry.findMany({
        where,
        orderBy: [{ dueDate: 'asc' }, { createdAt: 'asc' }],
        ...paginate(q.page, q.pageSize),
        include: {
          category: { select: { id: true, name: true } },
          branch: { select: { id: true, name: true } },
          vehicle: { select: { id: true, brand: true, model: true, plate: true } },
          sale: { select: { id: true, number: true } },
        },
      }),
      this.db.financialEntry.count({ where }),
      this.db.financialEntry.groupBy({ by: ['type', 'status'], where, _sum: { amountCents: true } }),
    ]);
    const sum = (type: EntryType, status: string) => sums.find((s) => s.type === type && s.status === status)?._sum.amountCents ?? 0;
    return {
      items: items.map((i) => ({ ...i, overdue: i.status === 'OPEN' && i.dueDate < today })),
      total,
      page: q.page,
      pageSize: q.pageSize,
      totals: {
        receivableOpen: sum('RECEIVABLE', 'OPEN'),
        receivablePaid: sum('RECEIVABLE', 'PAID'),
        payableOpen: sum('PAYABLE', 'OPEN'),
        payablePaid: sum('PAYABLE', 'PAID'),
      },
    };
  }

  async create(user: AuthenticatedUser, input: FinancialEntryInput) {
    assertBranchAccess(user, input.branchId);
    const category = await this.db.financialCategory.findFirst({ where: { id: input.categoryId, isActive: true } });
    if (!category) throw new BadRequestException('Categoria inválida.');
    if (category.type !== input.type) throw new BadRequestException('A categoria não corresponde ao tipo do lançamento.');
    if (input.vehicleId && !(await this.db.vehicle.count({ where: { id: input.vehicleId } }))) throw new BadRequestException('Veículo inválido.');
    if (input.branchId && !(await this.db.branch.count({ where: { id: input.branchId } }))) throw new BadRequestException('Filial inválida.');

    return this.tenant.transaction(async (tx) => {
      const entries = await this.createEntries(tx, user, { ...input, categoryId: category.id });
      await this.audit.log(
        { action: 'finance.entry_created', entity: 'FinancialEntry', entityId: entries[0].id, after: { type: input.type, description: input.description, amountCents: input.amountCents, installments: input.installments, category: category.name } },
        tx,
      );
      return entries;
    });
  }

  private async findEntry(user: AuthenticatedUser, id: string) {
    const entry = await this.db.financialEntry.findFirst({ where: { AND: [{ id }, this.branchScope(user)] }, include: { commission: true } });
    if (!entry) throw new NotFoundException('Lançamento não encontrado.');
    return entry;
  }

  async update(user: AuthenticatedUser, id: string, input: z.infer<typeof updateFinancialEntrySchema>) {
    const entry = await this.findEntry(user, id);
    if (entry.status !== 'OPEN') throw new BadRequestException('Somente lançamentos em aberto podem ser alterados.');
    if ((entry.saleId || entry.commission) && input.amountCents !== undefined && input.amountCents !== entry.amountCents) {
      throw new BadRequestException('O valor de lançamentos gerados por venda ou comissão é alterado pela própria venda.');
    }
    if (input.categoryId) {
      const cat = await this.db.financialCategory.findFirst({ where: { id: input.categoryId } });
      if (!cat || cat.type !== entry.type) throw new BadRequestException('Categoria inválida.');
    }
    const updated = await this.db.financialEntry.update({ where: { id }, data: input });
    await this.audit.log({
      action: 'finance.entry_updated',
      entity: 'FinancialEntry',
      entityId: id,
      before: { description: entry.description, amountCents: entry.amountCents, dueDate: entry.dueDate },
      after: { description: updated.description, amountCents: updated.amountCents, dueDate: updated.dueDate },
    });
    return updated;
  }

  /** Baixa (pagamento/recebimento). Se for uma comissão, ela também é marcada como paga. */
  async pay(user: AuthenticatedUser, id: string, input: z.infer<typeof payEntrySchema>) {
    const entry = await this.findEntry(user, id);
    if (entry.status !== 'OPEN') throw new BadRequestException('Este lançamento não está em aberto.');
    const paidAt = input.paidAt ?? new Date();
    return this.tenant.transaction(async (tx) => {
      const { count } = await tx.financialEntry.updateMany({
        where: { id, status: 'OPEN' },
        data: { status: 'PAID', paidAt, paidAmountCents: input.paidAmountCents ?? entry.amountCents, paymentMethod: input.paymentMethod ?? null },
      });
      if (count === 0) throw new BadRequestException('Este lançamento não está em aberto.');
      if (entry.commission) {
        await tx.commission.update({ where: { id: entry.commission.id }, data: { status: 'PAID', paidAt } });
      }
      await this.audit.log(
        { action: 'finance.entry_paid', entity: 'FinancialEntry', entityId: id, after: { amountCents: entry.amountCents, paidAmountCents: input.paidAmountCents ?? entry.amountCents, paidAt } },
        tx,
      );
      return tx.financialEntry.findFirstOrThrow({ where: { id } });
    });
  }

  /** Estorna uma baixa, voltando o lançamento para "em aberto". */
  async reopen(user: AuthenticatedUser, id: string) {
    const entry = await this.findEntry(user, id);
    if (entry.status !== 'PAID') throw new BadRequestException('Somente lançamentos pagos podem ser estornados.');
    return this.tenant.transaction(async (tx) => {
      await tx.financialEntry.update({ where: { id }, data: { status: 'OPEN', paidAt: null, paidAmountCents: null, paymentMethod: null } });
      if (entry.commission) await tx.commission.update({ where: { id: entry.commission.id }, data: { status: 'PENDING', paidAt: null } });
      await this.audit.log({ action: 'finance.entry_reopened', entity: 'FinancialEntry', entityId: id, before: { paidAt: entry.paidAt, paidAmountCents: entry.paidAmountCents } }, tx);
      return tx.financialEntry.findFirstOrThrow({ where: { id } });
    });
  }

  async cancel(user: AuthenticatedUser, id: string) {
    const entry = await this.findEntry(user, id);
    if (entry.status !== 'OPEN') throw new BadRequestException('Somente lançamentos em aberto podem ser cancelados.');
    if (entry.saleId) throw new BadRequestException('Lançamentos de venda são cancelados pelo cancelamento da venda.');
    return this.tenant.transaction(async (tx) => {
      await tx.financialEntry.update({ where: { id }, data: { status: 'CANCELED' } });
      if (entry.commission) await tx.commission.update({ where: { id: entry.commission.id }, data: { status: 'CANCELED' } });
      await this.audit.log({ action: 'finance.entry_canceled', entity: 'FinancialEntry', entityId: id, before: { description: entry.description, amountCents: entry.amountCents } }, tx);
    });
  }

  // ---------- Indicadores ----------
  async summary(user: AuthenticatedUser) {
    const today = startOfToday();
    const scope = this.branchScope(user);
    const agg = (where: Prisma.FinancialEntryWhereInput) =>
      this.db.financialEntry.aggregate({ where: { AND: [scope, where] }, _sum: { amountCents: true }, _count: true });
    const [recOpen, recOverdue, payOpen, payOverdue] = await Promise.all([
      agg({ type: 'RECEIVABLE', status: 'OPEN' }),
      agg({ type: 'RECEIVABLE', status: 'OPEN', dueDate: { lt: today } }),
      agg({ type: 'PAYABLE', status: 'OPEN' }),
      agg({ type: 'PAYABLE', status: 'OPEN', dueDate: { lt: today } }),
    ]);
    const v = (a: { _sum: { amountCents: number | null }; _count: number }) => ({ amountCents: a._sum.amountCents ?? 0, count: a._count });
    return { receivableOpen: v(recOpen), receivableOverdue: v(recOverdue), payableOpen: v(payOpen), payableOverdue: v(payOverdue) };
  }

  /**
   * Fluxo de caixa mensal: realizado (pelo dia do pagamento) e previsto
   * (lançamentos em aberto pelo vencimento). Inclui os próximos 3 meses.
   */
  async cashFlow(user: AuthenticatedUser, q: z.infer<typeof cashFlowQuerySchema>) {
    if (q.branchId) assertBranchAccess(user, q.branchId);
    const now = new Date();
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (q.months - 1), 1));
    const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 4, 1));
    const scope: Prisma.FinancialEntryWhereInput = { AND: [this.branchScope(user), q.branchId ? { branchId: q.branchId } : {}] };
    const [paid, open, overdue] = await Promise.all([
      this.db.financialEntry.findMany({ where: { ...scope, status: 'PAID', paidAt: { gte: start, lt: end } }, select: { type: true, paidAt: true, paidAmountCents: true, amountCents: true } }),
      this.db.financialEntry.findMany({ where: { ...scope, status: 'OPEN', dueDate: { gte: start, lt: end } }, select: { type: true, dueDate: true, amountCents: true } }),
      this.db.financialEntry.groupBy({ by: ['type'], where: { ...scope, status: 'OPEN', dueDate: { lt: start } }, _sum: { amountCents: true } }),
    ]);
    const key = (d: Date) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    const months: Record<string, { month: string; receivedCents: number; paidCents: number; expectedInCents: number; expectedOutCents: number }> = {};
    for (let d = new Date(start); d < end; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))) {
      months[key(d)] = { month: key(d), receivedCents: 0, paidCents: 0, expectedInCents: 0, expectedOutCents: 0 };
    }
    for (const e of paid) {
      const m = months[key(e.paidAt!)];
      if (!m) continue;
      const v = e.paidAmountCents ?? e.amountCents;
      if (e.type === 'RECEIVABLE') m.receivedCents += v;
      else m.paidCents += v;
    }
    for (const e of open) {
      const m = months[key(e.dueDate)];
      if (!m) continue;
      if (e.type === 'RECEIVABLE') m.expectedInCents += e.amountCents;
      else m.expectedOutCents += e.amountCents;
    }
    return {
      currentMonth: key(now),
      months: Object.values(months),
      overdueBeforePeriod: {
        receivableCents: overdue.find((o) => o.type === 'RECEIVABLE')?._sum.amountCents ?? 0,
        payableCents: overdue.find((o) => o.type === 'PAYABLE')?._sum.amountCents ?? 0,
      },
    };
  }

  /** Soma das despesas (não canceladas) lançadas em um veículo. */
  async vehicleExpenses(tx: Tx, vehicleId: string) {
    const r = await tx.financialEntry.aggregate({
      where: { vehicleId, type: 'PAYABLE', status: { not: 'CANCELED' }, category: { key: 'vehicle_expense' } },
      _sum: { amountCents: true },
    });
    return r._sum.amountCents ?? 0;
  }

  canSeeFinance(user: AuthenticatedUser) {
    return user.permissions.includes(PERMISSIONS.FINANCE_VIEW);
  }
}

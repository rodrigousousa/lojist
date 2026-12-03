import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, Vehicle } from '@prisma/client';
import { z } from 'zod';
import {
  PERMISSIONS,
  VehicleInput,
  transferVehicleSchema,
  updateVehicleSchema,
  vehicleExpenseSchema,
  vehicleListQuerySchema,
} from '@lojist/shared';
import { TenantPrisma } from '../prisma/tenant-prisma.service';
import { AuditService } from '../common/audit.service';
import { AuthenticatedUser } from '../common/request-context';
import { assertBranchAccess, branchFilter } from '../common/branch-scope';
import { paginate } from '../common/pagination';
import { StorageService } from '../storage/storage.service';
import { FinanceService } from '../finance/finance.service';

type ListQuery = z.infer<typeof vehicleListQuerySchema>;
type UpdateInput = z.infer<typeof updateVehicleSchema>;
type TransferInput = z.infer<typeof transferVehicleSchema>;
type ExpenseInput = z.infer<typeof vehicleExpenseSchema>;

const MAX_PHOTOS = 30;

/** Remove o custo de aquisição para quem não tem permissão de ver custos. */
function redact<T extends Partial<Vehicle>>(user: AuthenticatedUser, v: T): T {
  if (user.permissions.includes(PERMISSIONS.INVENTORY_VIEW_COSTS)) return v;
  const { acquisitionCents: _omit, ...rest } = v;
  return { ...rest, acquisitionCents: null } as T;
}

@Injectable()
export class VehiclesService {
  constructor(
    private readonly tenant: TenantPrisma,
    private readonly audit: AuditService,
    private readonly storage: StorageService,
    private readonly finance: FinanceService,
  ) {}

  private get db() {
    return this.tenant.client;
  }

  async list(user: AuthenticatedUser, q: ListQuery) {
    if (q.branchId) assertBranchAccess(user, q.branchId);
    const search = q.search?.trim();
    const where: Prisma.VehicleWhereInput = {
      AND: [
        branchFilter(user),
        q.branchId ? { branchId: q.branchId } : {},
        q.status ? { status: q.status } : { status: { not: 'WRITTEN_OFF' } },
        q.brand ? { brand: { equals: q.brand, mode: 'insensitive' } } : {},
        q.yearMin ? { yearModel: { gte: q.yearMin } } : {},
        q.yearMax ? { yearModel: { lte: q.yearMax } } : {},
        q.priceMin ? { listPriceCents: { gte: q.priceMin } } : {},
        q.priceMax ? { listPriceCents: { lte: q.priceMax } } : {},
        search
          ? {
              OR: [
                { plate: { contains: search.toUpperCase().replace(/[^A-Z0-9]/g, '') || search } },
                { brand: { contains: search, mode: 'insensitive' } },
                { model: { contains: search, mode: 'insensitive' } },
                { version: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {},
      ],
    };
    const [items, total, brands] = await Promise.all([
      this.db.vehicle.findMany({
        where,
        orderBy: { entryDate: 'desc' },
        ...paginate(q.page, q.pageSize),
        include: {
          branch: { select: { id: true, name: true } },
          photos: { orderBy: { position: 'asc' }, take: 1, select: { id: true } },
        },
      }),
      this.db.vehicle.count({ where }),
      this.db.vehicle.findMany({ where: branchFilter(user), distinct: ['brand'], select: { brand: true }, orderBy: { brand: 'asc' } }),
    ]);
    return {
      items: items.map((v) => redact(user, v)),
      total,
      page: q.page,
      pageSize: q.pageSize,
      brands: brands.map((b) => b.brand),
    };
  }

  async get(user: AuthenticatedUser, id: string) {
    const v = await this.db.vehicle.findFirst({
      where: { id, ...branchFilter(user) },
      include: {
        branch: { select: { id: true, name: true } },
        photos: { orderBy: { position: 'asc' }, select: { id: true, position: true, mimeType: true } },
        events: { orderBy: { createdAt: 'desc' }, take: 50 },
        evaluation: { select: { id: true, result: true, maxPurchasePriceCents: true, policyVersion: true, createdAt: true, userName: true } },
      },
    });
    if (!v) throw new NotFoundException('Veículo não encontrado.');
    const redacted = redact(user, v);
    const seeCosts = user.permissions.includes(PERMISSIONS.INVENTORY_VIEW_COSTS);
    if (!seeCosts) {
      // Eventos de preço podem conter custo; mantenha apenas preço anunciado.
      redacted.events = redacted.events.map((e) => (e.type === 'created' ? { ...e, data: null } : e));
    }
    let costs = null;
    if (seeCosts) {
      const expenses = await this.db.financialEntry.findMany({
        where: { vehicleId: id, type: 'PAYABLE', status: { not: 'CANCELED' }, category: { key: 'vehicle_expense' } },
        orderBy: { dueDate: 'desc' },
        select: { id: true, description: true, amountCents: true, dueDate: true, status: true, counterparty: true },
      });
      const expensesCents = expenses.reduce((a, e) => a + e.amountCents, 0);
      const totalCostCents = (v.acquisitionCents ?? 0) + expensesCents;
      costs = {
        expenses,
        expensesCents,
        totalCostCents,
        expectedMarginCents: v.listPriceCents ? v.listPriceCents - totalCostCents : null,
      };
    }
    const sale = await this.db.sale.findFirst({ where: { vehicleId: id, status: 'COMPLETED' }, select: { id: true, number: true, completedAt: true } });
    return { ...redacted, costs, sale };
  }

  private async assertActiveBranch(branchId: string) {
    if (!(await this.db.branch.count({ where: { id: branchId, isActive: true } }))) {
      throw new BadRequestException('Filial inválida ou inativa.');
    }
  }

  async create(user: AuthenticatedUser, input: VehicleInput) {
    assertBranchAccess(user, input.branchId);
    await this.assertActiveBranch(input.branchId);
    const companyId = user.companyId!;
    const { entryDate, payable, ...rest } = input;
    if (!user.permissions.includes(PERMISSIONS.INVENTORY_VIEW_COSTS)) rest.acquisitionCents = null;

    return this.tenant.transaction(async (tx) => {
      const vehicle = await tx.vehicle.create({
        data: {
          ...rest,
          plate: rest.plate ?? null,
          companyId,
          entryDate: entryDate ?? undefined,
          createdById: user.id,
          createdByName: user.name,
          events: { create: { companyId, type: 'created', data: { source: 'manual' }, userId: user.id, userName: user.name } },
        },
      });
      if (payable && vehicle.acquisitionCents) {
        await this.finance.createEntries(tx, user, {
          type: 'PAYABLE',
          categoryKey: 'vehicle_purchase',
          description: `Compra do veículo ${[vehicle.brand, vehicle.model, vehicle.plate].filter(Boolean).join(' ')}`,
          amountCents: vehicle.acquisitionCents,
          dueDate: payable.dueDate,
          installments: payable.installments,
          paid: payable.paid,
          paymentMethod: payable.paymentMethod ?? null,
          counterparty: payable.counterparty ?? null,
          branchId: vehicle.branchId,
          vehicleId: vehicle.id,
        });
      }
      await this.audit.log(
        { action: 'vehicle.created', entity: 'Vehicle', entityId: vehicle.id, after: { plate: vehicle.plate, brand: vehicle.brand, model: vehicle.model, acquisitionCents: vehicle.acquisitionCents, listPriceCents: vehicle.listPriceCents } },
        tx,
      );
      return redact(user, vehicle);
    });
  }

  async update(user: AuthenticatedUser, id: string, input: UpdateInput) {
    const before = await this.db.vehicle.findFirst({ where: { id, ...branchFilter(user) } });
    if (!before) throw new NotFoundException('Veículo não encontrado.');
    const data: UpdateInput = { ...input };
    if (!user.permissions.includes(PERMISSIONS.INVENTORY_VIEW_COSTS)) delete data.acquisitionCents;
    const companyId = user.companyId!;

    return this.tenant.transaction(async (tx) => {
      const vehicle = await tx.vehicle.update({ where: { id }, data: { ...data, entryDate: data.entryDate ?? undefined } });
      const events: Prisma.VehicleEventCreateManyInput[] = [];
      const base = { companyId, vehicleId: id, userId: user.id, userName: user.name };

      if (data.status && data.status !== before.status) {
        events.push({ ...base, type: 'status_change', data: { from: before.status, to: data.status } });
        await this.audit.log({ action: 'vehicle.status_changed', entity: 'Vehicle', entityId: id, before: { status: before.status }, after: { status: data.status } }, tx);
      }
      if (data.listPriceCents !== undefined && data.listPriceCents !== before.listPriceCents) {
        events.push({ ...base, type: 'price_change', data: { field: 'listPriceCents', from: before.listPriceCents, to: data.listPriceCents } });
        await this.audit.log({ action: 'vehicle.price_changed', entity: 'Vehicle', entityId: id, before: { listPriceCents: before.listPriceCents }, after: { listPriceCents: data.listPriceCents } }, tx);
      }
      if (data.acquisitionCents !== undefined && data.acquisitionCents !== before.acquisitionCents) {
        await this.audit.log({ action: 'vehicle.cost_changed', entity: 'Vehicle', entityId: id, before: { acquisitionCents: before.acquisitionCents }, after: { acquisitionCents: data.acquisitionCents } }, tx);
      }
      if (events.length) await tx.vehicleEvent.createMany({ data: events });
      if (!events.length && data.acquisitionCents === undefined) {
        await this.audit.log({ action: 'vehicle.updated', entity: 'Vehicle', entityId: id, after: data }, tx);
      }
      return redact(user, vehicle);
    });
  }

  async transfer(user: AuthenticatedUser, id: string, input: TransferInput) {
    const v = await this.db.vehicle.findFirst({ where: { id, ...branchFilter(user) } });
    if (!v) throw new NotFoundException('Veículo não encontrado.');
    if (v.branchId === input.toBranchId) throw new BadRequestException('O veículo já está nesta filial.');
    if (v.status === 'SOLD' || v.status === 'WRITTEN_OFF') throw new BadRequestException('Veículos vendidos ou baixados não podem ser transferidos.');
    assertBranchAccess(user, input.toBranchId);
    await this.assertActiveBranch(input.toBranchId);

    return this.tenant.transaction(async (tx) => {
      const updated = await tx.vehicle.update({ where: { id }, data: { branchId: input.toBranchId } });
      await tx.vehicleEvent.create({
        data: { companyId: user.companyId!, vehicleId: id, type: 'transfer', data: { from: v.branchId, to: input.toBranchId, reason: input.reason }, userId: user.id, userName: user.name },
      });
      await this.audit.log({ action: 'vehicle.transferred', entity: 'Vehicle', entityId: id, before: { branchId: v.branchId }, after: { branchId: input.toBranchId, reason: input.reason } }, tx);
      return redact(user, updated);
    });
  }

  // ---------- Fotos ----------
  async addPhoto(user: AuthenticatedUser, id: string, file: { buffer: Buffer } | undefined) {
    if (!file?.buffer?.length) throw new BadRequestException('Envie uma imagem.');
    const v = await this.db.vehicle.findFirst({ where: { id, ...branchFilter(user) }, include: { _count: { select: { photos: true } } } });
    if (!v) throw new NotFoundException('Veículo não encontrado.');
    if (v._count.photos >= MAX_PHOTOS) throw new BadRequestException(`Limite de ${MAX_PHOTOS} fotos por veículo.`);
    const stored = await this.storage.saveImage(user.companyId!, `vehicles/${id}`, file.buffer);
    try {
      return await this.db.vehiclePhoto.create({
        data: { companyId: user.companyId!, vehicleId: id, storageKey: stored.key, mimeType: stored.mimeType, sizeBytes: stored.sizeBytes, position: v._count.photos },
        select: { id: true, position: true, mimeType: true },
      });
    } catch (err) {
      await this.storage.remove(stored.key);
      throw err;
    }
  }

  async readPhoto(user: AuthenticatedUser, vehicleId: string, photoId: string) {
    const photo = await this.db.vehiclePhoto.findFirst({ where: { id: photoId, vehicleId, vehicle: branchFilter(user) } });
    if (!photo) throw new NotFoundException('Foto não encontrada.');
    return { buffer: await this.storage.read(photo.storageKey), mimeType: photo.mimeType };
  }

  async removePhoto(user: AuthenticatedUser, vehicleId: string, photoId: string) {
    const photo = await this.db.vehiclePhoto.findFirst({ where: { id: photoId, vehicleId, vehicle: branchFilter(user) } });
    if (!photo) throw new NotFoundException('Foto não encontrada.');
    await this.db.vehiclePhoto.delete({ where: { id: photoId } });
    await this.storage.remove(photo.storageKey);
    await this.audit.log({ action: 'vehicle.photo_removed', entity: 'Vehicle', entityId: vehicleId, before: { photoId } });
  }

  // ---------- Despesas do veículo ----------
  /** Lança uma despesa de preparação/documentação vinculada ao veículo (conta a pagar). */
  async addExpense(user: AuthenticatedUser, id: string, input: ExpenseInput) {
    const v = await this.db.vehicle.findFirst({ where: { id, ...branchFilter(user) } });
    if (!v) throw new NotFoundException('Veículo não encontrado.');
    return this.tenant.transaction(async (tx) => {
      const [entry] = await this.finance.createEntries(tx, user, {
        type: 'PAYABLE',
        categoryKey: 'vehicle_expense',
        description: `${input.description} — ${[v.brand, v.model, v.plate].filter(Boolean).join(' ')}`,
        amountCents: input.amountCents,
        dueDate: input.dueDate,
        paid: input.paid,
        paymentMethod: input.paymentMethod ?? null,
        counterparty: input.counterparty ?? null,
        branchId: v.branchId,
        vehicleId: v.id,
      });
      await tx.vehicleEvent.create({
        data: { companyId: user.companyId!, vehicleId: id, type: 'expense', data: { description: input.description, amountCents: input.amountCents }, userId: user.id, userName: user.name },
      });
      await this.audit.log({ action: 'vehicle.expense_added', entity: 'Vehicle', entityId: id, after: { description: input.description, amountCents: input.amountCents, entryId: entry.id } }, tx);
      return entry;
    });
  }
}

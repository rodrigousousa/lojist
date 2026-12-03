import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, VehicleEvaluation, VehicleStatus } from '@prisma/client';
import { z } from 'zod';
import {
  EvaluationInputDto,
  PERMISSIONS,
  PolicyRule,
  convertEvaluationSchema,
  evaluatePurchase,
  evaluationListQuerySchema,
} from '@lojist/shared';
import { TenantPrisma } from '../prisma/tenant-prisma.service';
import { FinanceService } from '../finance/finance.service';
import { AuditService } from '../common/audit.service';
import { AuthenticatedUser } from '../common/request-context';
import { assertBranchAccess } from '../common/branch-scope';
import { paginate } from '../common/pagination';

type ListQuery = z.infer<typeof evaluationListQuerySchema>;
type ConvertInput = z.infer<typeof convertEvaluationSchema>;

function snapshotRule(e: Pick<VehicleEvaluation, 'policyMarginType' | 'policyMinDiscountCents' | 'policyMinDiscountBps'>): PolicyRule | null {
  if (!e.policyMarginType) return null;
  return { marginType: e.policyMarginType, minDiscountCents: e.policyMinDiscountCents, minDiscountBps: e.policyMinDiscountBps };
}

/** Recalcula o resultado com a política gravada na avaliação (não a atual). */
export function withOutcome<T extends VehicleEvaluation>(e: T) {
  const outcome = evaluatePurchase({
    fipeValueCents: e.fipeValueCents,
    askingPriceCents: e.askingPriceCents,
    negotiatedPriceCents: e.negotiatedPriceCents,
    policy: snapshotRule(e),
  });
  return { ...e, outcome };
}

@Injectable()
export class EvaluationsService {
  constructor(
    private readonly tenant: TenantPrisma,
    private readonly audit: AuditService,
    private readonly finance: FinanceService,
  ) {}

  private get db() {
    return this.tenant.client;
  }

  /** Quem não tem "ver todas" enxerga apenas as próprias avaliações. */
  private visibility(user: AuthenticatedUser): Prisma.VehicleEvaluationWhereInput {
    if (!user.permissions.includes(PERMISSIONS.EVALUATIONS_VIEW_ALL)) return { userId: user.id };
    if (user.branchIds === null) return {};
    return { OR: [{ userId: user.id }, { branchId: null }, { branchId: { in: user.branchIds } }] };
  }

  private flatten(input: EvaluationInputDto) {
    const v = input.vehicle;
    const f = input.fipe;
    const fipeSource = f.fipeValueCents ? (f.fipeSource ?? 'MANUAL') : null;
    return {
      plate: input.plate ?? null,
      vehicleDataSource: input.vehicleDataSource,
      brand: v.brand, model: v.model, version: v.version,
      yearManufacture: v.yearManufacture ?? null, yearModel: v.yearModel ?? null,
      engine: v.engine, fuel: v.fuel ?? null, transmission: v.transmission ?? null,
      color: v.color, mileage: v.mileage ?? null,
      vehicleType: f.vehicleType,
      fipeCode: f.fipeCode, fipeBrand: f.fipeBrand, fipeModel: f.fipeModel,
      fipeYearModel: f.fipeYearModel, fipeFuel: f.fipeFuel,
      fipeValueCents: f.fipeValueCents ?? null, fipeReferenceMonth: f.fipeReferenceMonth,
      fipeSource,
      askingPriceCents: input.askingPriceCents ?? null,
      negotiatedPriceCents: input.negotiatedPriceCents ?? null,
      sellerName: input.seller.name,
      sellerPhone: input.seller.phone,
      sellerDocument: input.seller.document,
      notes: input.notes,
    };
  }

  async create(user: AuthenticatedUser, input: EvaluationInputDto) {
    assertBranchAccess(user, input.branchId);
    if (input.branchId && !(await this.db.branch.count({ where: { id: input.branchId, isActive: true } }))) {
      throw new BadRequestException('Filial inválida.');
    }
    if (input.plateLookupId && !(await this.db.plateLookup.count({ where: { id: input.plateLookupId } }))) {
      throw new BadRequestException('Consulta de placa inválida.');
    }
    const policy = await this.db.purchasePolicy.findFirst({ where: { isCurrent: true } });
    const data = this.flatten(input);
    const outcome = evaluatePurchase({ ...data, policy });

    const evaluation = await this.tenant.transaction(async (tx) => {
      const created = await tx.vehicleEvaluation.create({
        data: {
          ...data,
          companyId: user.companyId!,
          branchId: input.branchId ?? null,
          plateLookupId: input.plateLookupId ?? null,
          userId: user.id,
          userName: user.name,
          policyId: policy?.id ?? null,
          policyVersion: policy?.version ?? null,
          policyMarginType: policy?.marginType ?? null,
          policyMinDiscountCents: policy?.minDiscountCents ?? null,
          policyMinDiscountBps: policy?.minDiscountBps ?? null,
          maxPurchasePriceCents: outcome.maxPurchasePriceCents,
          result: outcome.result,
        },
      });
      await this.audit.log(
        { action: 'evaluation.created', entity: 'VehicleEvaluation', entityId: created.id, after: { plate: created.plate, fipeValueCents: created.fipeValueCents, askingPriceCents: created.askingPriceCents, negotiatedPriceCents: created.negotiatedPriceCents, result: created.result, policyVersion: created.policyVersion } },
        tx,
      );
      return created;
    });
    return withOutcome(evaluation);
  }

  /**
   * Atualiza uma avaliação em andamento (ex.: nova rodada de negociação).
   * Mantém a política gravada na criação; se não havia política, aplica a
   * vigente agora e a registra.
   */
  async update(user: AuthenticatedUser, id: string, input: EvaluationInputDto) {
    const current = await this.findVisible(user, id);
    if (current.vehicleId) throw new BadRequestException('Esta avaliação já foi convertida em veículo do estoque.');
    if (current.userId !== user.id && !user.permissions.includes(PERMISSIONS.EVALUATIONS_VIEW_ALL)) {
      throw new ForbiddenException('Você não pode alterar esta avaliação.');
    }
    assertBranchAccess(user, input.branchId);

    let policyFields = {};
    let rule = snapshotRule(current);
    if (!rule) {
      const policy = await this.db.purchasePolicy.findFirst({ where: { isCurrent: true } });
      if (policy) {
        rule = policy;
        policyFields = {
          policyId: policy.id, policyVersion: policy.version, policyMarginType: policy.marginType,
          policyMinDiscountCents: policy.minDiscountCents, policyMinDiscountBps: policy.minDiscountBps,
        };
      }
    }
    const data = this.flatten(input);
    const outcome = evaluatePurchase({ ...data, policy: rule });

    const updated = await this.tenant.transaction(async (tx) => {
      const u = await tx.vehicleEvaluation.update({
        where: { id },
        data: { ...data, ...policyFields, branchId: input.branchId ?? current.branchId, maxPurchasePriceCents: outcome.maxPurchasePriceCents, result: outcome.result },
      });
      await this.audit.log(
        {
          action: 'evaluation.updated',
          entity: 'VehicleEvaluation',
          entityId: id,
          before: { fipeValueCents: current.fipeValueCents, askingPriceCents: current.askingPriceCents, negotiatedPriceCents: current.negotiatedPriceCents, result: current.result },
          after: { fipeValueCents: u.fipeValueCents, askingPriceCents: u.askingPriceCents, negotiatedPriceCents: u.negotiatedPriceCents, result: u.result },
        },
        tx,
      );
      return u;
    });
    return withOutcome(updated);
  }

  private async findVisible(user: AuthenticatedUser, id: string) {
    const e = await this.db.vehicleEvaluation.findFirst({ where: { AND: [{ id }, this.visibility(user)] } });
    if (!e) throw new NotFoundException('Avaliação não encontrada.');
    return e;
  }

  async get(user: AuthenticatedUser, id: string) {
    const e = await this.db.vehicleEvaluation.findFirst({
      where: { AND: [{ id }, this.visibility(user)] },
      include: {
        branch: { select: { id: true, name: true } },
        vehicle: { select: { id: true, status: true, plate: true } },
      },
    });
    if (!e) throw new NotFoundException('Avaliação não encontrada.');
    return withOutcome(e);
  }

  async list(user: AuthenticatedUser, q: ListQuery) {
    const search = q.search?.trim();
    const where: Prisma.VehicleEvaluationWhereInput = {
      AND: [
        this.visibility(user),
        q.result ? { result: q.result } : {},
        search
          ? {
              OR: [
                { plate: { contains: search.toUpperCase().replace(/[^A-Z0-9]/g, '') || search } },
                { brand: { contains: search, mode: 'insensitive' } },
                { model: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {},
      ],
    };
    const [items, total] = await Promise.all([
      this.db.vehicleEvaluation.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        ...paginate(q.page, q.pageSize),
        select: {
          id: true, plate: true, brand: true, model: true, version: true, yearModel: true,
          fipeValueCents: true, askingPriceCents: true, negotiatedPriceCents: true, maxPurchasePriceCents: true,
          result: true, userName: true, createdAt: true, vehicleId: true, policyVersion: true,
        },
      }),
      this.db.vehicleEvaluation.count({ where }),
    ]);
    return { items, total, page: q.page, pageSize: q.pageSize };
  }

  /**
   * Converte a avaliação em veículo no estoque, sem redigitar dados.
   * - Dentro da política: quem gerencia estoque pode converter.
   * - Fora da política: exige autorização de quem gerencia a política (ADMIN
   *   ou usuário autorizado), e a exceção fica registrada na auditoria.
   * - Com `payable`, gera a conta a pagar ao vendedor do veículo.
   */
  async convert(user: AuthenticatedUser, id: string, input: ConvertInput) {
    const e = await this.findVisible(user, id);
    assertBranchAccess(user, input.branchId);
    if (!(await this.db.branch.count({ where: { id: input.branchId, isActive: true } }))) {
      throw new BadRequestException('Filial inválida.');
    }
    return this.tenant.transaction((tx) =>
      this.convertInTx(tx, user, e.id, {
        branchId: input.branchId,
        acquisitionCents: input.acquisitionCents ?? e.negotiatedPriceCents ?? e.askingPriceCents,
        listPriceCents: input.listPriceCents ?? null,
        mileage: input.mileage ?? null,
        status: input.status,
        payable: input.payable ?? null,
        source: 'evaluation',
      }),
    );
  }

  /**
   * Conversão dentro de uma transação existente. Usada também pela venda,
   * quando o veículo de troca entra no estoque (sem conta a pagar: o valor
   * é abatido do preço da venda).
   */
  async convertInTx(
    tx: Prisma.TransactionClient,
    user: AuthenticatedUser,
    evaluationId: string,
    opts: {
      branchId: string;
      acquisitionCents: number | null;
      listPriceCents?: number | null;
      mileage?: number | null;
      status: VehicleStatus;
      payable?: ConvertInput['payable'];
      source: 'evaluation' | 'trade_in';
      saleNumber?: number;
    },
  ) {
    const e = await tx.vehicleEvaluation.findFirst({ where: { id: evaluationId } });
    if (!e) throw new NotFoundException('Avaliação não encontrada.');
    if (e.vehicleId) throw new BadRequestException('Esta avaliação já foi convertida em veículo do estoque.');
    if (e.result === 'PENDING') throw new BadRequestException('Conclua a avaliação antes de cadastrar o veículo no estoque.');
    const outsidePolicy = e.result === 'OUTSIDE_POLICY';
    if (outsidePolicy && !user.permissions.includes(PERMISSIONS.POLICY_MANAGE)) {
      throw new ForbiddenException('Compras fora da política precisam ser autorizadas pelo Administrador.');
    }
    if (!e.brand || !e.model) throw new BadRequestException('Informe marca e modelo na avaliação antes de converter.');

    const companyId = user.companyId!;
    const vehicle = await tx.vehicle.create({
      data: {
        companyId,
        branchId: opts.branchId,
        plate: e.plate,
        brand: e.brand,
        model: e.model,
        version: e.version,
        yearManufacture: e.yearManufacture,
        yearModel: e.yearModel,
        mileage: opts.mileage ?? e.mileage,
        color: e.color,
        fuel: e.fuel,
        transmission: e.transmission,
        engine: e.engine,
        acquisitionCents: opts.acquisitionCents,
        fipeValueCents: e.fipeValueCents,
        fipeCode: e.fipeCode,
        fipeReferenceMonth: e.fipeReferenceMonth,
        listPriceCents: opts.listPriceCents ?? null,
        status: opts.status,
        createdById: user.id,
        createdByName: user.name,
        events: {
          create: {
            companyId,
            type: 'created',
            data: { source: opts.source, evaluationId: e.id, outsidePolicy, saleNumber: opts.saleNumber },
            userId: user.id,
            userName: user.name,
          },
        },
      },
    });
    // Condição vehicleId = null evita conversão dupla em requisições simultâneas.
    const { count } = await tx.vehicleEvaluation.updateMany({ where: { id: e.id, vehicleId: null }, data: { vehicleId: vehicle.id } });
    if (count === 0) throw new BadRequestException('Esta avaliação já foi convertida em veículo do estoque.');

    if (opts.payable && opts.acquisitionCents) {
      const title = [e.brand, e.model, e.plate].filter(Boolean).join(' ');
      await this.finance.createEntries(tx, user, {
        type: 'PAYABLE',
        categoryKey: 'vehicle_purchase',
        description: `Compra do veículo ${title}`,
        amountCents: opts.acquisitionCents,
        dueDate: opts.payable.dueDate,
        installments: opts.payable.installments,
        paid: opts.payable.paid,
        paymentMethod: opts.payable.paymentMethod ?? null,
        counterparty: opts.payable.counterparty ?? e.sellerName ?? null,
        branchId: opts.branchId,
        vehicleId: vehicle.id,
      });
    }

    await this.audit.log(
      {
        action: outsidePolicy ? 'vehicle.purchased_outside_policy' : 'vehicle.purchased',
        entity: 'Vehicle',
        entityId: vehicle.id,
        after: { evaluationId: e.id, source: opts.source, plate: vehicle.plate, acquisitionCents: opts.acquisitionCents, fipeValueCents: e.fipeValueCents, maxPurchasePriceCents: e.maxPurchasePriceCents, policyVersion: e.policyVersion, saleNumber: opts.saleNumber },
      },
      tx,
    );
    return vehicle;
  }
}

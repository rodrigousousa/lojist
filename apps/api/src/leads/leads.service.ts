import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { LeadStage, Prisma } from '@prisma/client';
import { z } from 'zod';
import {
  LEAD_STAGE_LABELS,
  LeadInput,
  OPEN_LEAD_STAGES,
  PERMISSIONS,
  agendaQuerySchema,
  leadInteractionSchema,
  leadListQuerySchema,
  moveLeadSchema,
  updateLeadSchema,
} from '@lojist/shared';
import { TenantPrisma } from '../prisma/tenant-prisma.service';
import { AuditService } from '../common/audit.service';
import { AuthenticatedUser } from '../common/request-context';
import { assertBranchAccess } from '../common/branch-scope';

type Tx = Prisma.TransactionClient;
const OPEN = OPEN_LEAD_STAGES as LeadStage[];
const STAGE_ORDER: LeadStage[] = ['NEW', 'IN_SERVICE', 'VISIT_SCHEDULED', 'PROPOSAL', 'NEGOTIATION'];
const CONTACT_TYPES = ['NOTE', 'CALL', 'WHATSAPP', 'EMAIL'];

const leadInclude = {
  customer: { select: { id: true, name: true, phone: true, email: true } },
  vehicle: { select: { id: true, brand: true, model: true, yearModel: true, plate: true, listPriceCents: true, status: true } },
} as const;

/**
 * CRM: oportunidades de venda (leads) e funil.
 *
 * Automações do funil:
 *  - contato registrado em lead novo → "Em atendimento";
 *  - visita agendada → "Visita agendada";
 *  - proposta criada a partir do lead → "Proposta";
 *  - venda concluída → "Venda concluída"; venda cancelada → volta para "Negociação".
 */
@Injectable()
export class LeadsService {
  constructor(
    private readonly tenant: TenantPrisma,
    private readonly audit: AuditService,
  ) {}

  private get db() {
    return this.tenant.client;
  }

  visibility(user: AuthenticatedUser): Prisma.LeadWhereInput {
    const and: Prisma.LeadWhereInput[] = [];
    if (user.branchIds !== null) and.push({ OR: [{ branchId: null }, { branchId: { in: user.branchIds } }] });
    if (!user.permissions.includes(PERMISSIONS.CRM_VIEW_ALL)) and.push({ assignedToId: user.id });
    return and.length ? { AND: and } : {};
  }

  async findVisible(user: AuthenticatedUser, id: string, tx?: Tx) {
    const lead = await (tx ?? this.db).lead.findFirst({ where: { AND: [{ id }, this.visibility(user)] } });
    if (!lead) throw new NotFoundException('Lead não encontrado.');
    return lead;
  }

  private async resolveAssignee(user: AuthenticatedUser, assignedToId: string | null | undefined) {
    const id = assignedToId ?? user.id;
    if (id !== user.id && !user.permissions.includes(PERMISSIONS.CRM_ASSIGN)) {
      throw new ForbiddenException('Você não pode atribuir leads a outros vendedores.');
    }
    const u = await this.db.user.findFirst({ where: { id, isActive: true }, select: { id: true, name: true } });
    if (!u) throw new BadRequestException('Vendedor inválido.');
    return u;
  }

  private log(tx: Tx, user: AuthenticatedUser, leadId: string, type: 'STAGE_CHANGE' | 'SYSTEM' | 'NOTE' | 'TASK', content: string, data?: object, scheduledAt?: Date | null) {
    return tx.leadInteraction.create({
      data: { companyId: user.companyId!, leadId, type, content, data: data as any, scheduledAt: scheduledAt ?? null, userId: user.id, userName: user.name },
    });
  }

  /** Próxima ação = primeiro agendamento pendente. */
  private async refreshNextAction(tx: Tx, leadId: string) {
    const next = await tx.leadInteraction.findFirst({
      where: { leadId, done: false, scheduledAt: { not: null } },
      orderBy: { scheduledAt: 'asc' },
      select: { scheduledAt: true },
    });
    await tx.lead.update({ where: { id: leadId }, data: { nextActionAt: next?.scheduledAt ?? null } });
  }

  private async changeStage(tx: Tx, user: AuthenticatedUser, lead: { id: string; stage: LeadStage }, to: LeadStage, extra: Prisma.LeadUpdateInput = {}, reason?: string) {
    if (lead.stage === to) return;
    await tx.lead.update({ where: { id: lead.id }, data: { stage: to, stageChangedAt: new Date(), ...extra } });
    await this.log(tx, user, lead.id, 'STAGE_CHANGE', `${LEAD_STAGE_LABELS[lead.stage]} → ${LEAD_STAGE_LABELS[to]}${reason ? ` — ${reason}` : ''}`, { from: lead.stage, to });
  }

  // ---------- Consultas ----------
  async board(user: AuthenticatedUser, q: z.infer<typeof leadListQuerySchema>) {
    const closedSince = new Date(Date.now() - q.closedDays * 86_400_000);
    const s = q.search?.trim();
    const where: Prisma.LeadWhereInput = {
      AND: [
        this.visibility(user),
        q.stage ? { stage: q.stage } : { OR: [{ stage: { in: OPEN } }, { stage: { in: ['WON', 'LOST'] }, stageChangedAt: { gte: closedSince } }] },
        q.assignedToId ? { assignedToId: q.assignedToId } : {},
        q.source ? { source: q.source } : {},
        s
          ? {
              OR: [
                { customer: { name: { contains: s, mode: 'insensitive' } } },
                { customer: { phone: { contains: s.replace(/\D/g, '') || s } } },
                { interest: { contains: s, mode: 'insensitive' } },
                { vehicle: { model: { contains: s, mode: 'insensitive' } } },
              ],
            }
          : {},
      ],
    };
    const leads = await this.db.lead.findMany({ where, include: leadInclude, orderBy: [{ nextActionAt: { sort: 'asc', nulls: 'last' } }, { stageChangedAt: 'desc' }], take: 500 });
    const now = new Date();
    return {
      leads: leads.map((l) => ({ ...l, overdue: !!l.nextActionAt && l.nextActionAt < now && OPEN.includes(l.stage) })),
      truncated: leads.length === 500,
    };
  }

  async get(user: AuthenticatedUser, id: string) {
    const lead = await this.db.lead.findFirst({
      where: { AND: [{ id }, this.visibility(user)] },
      include: {
        ...leadInclude,
        branch: { select: { id: true, name: true } },
        interactions: { orderBy: [{ createdAt: 'desc' }] },
        sales: { orderBy: { createdAt: 'desc' }, select: { id: true, number: true, status: true, priceCents: true, createdAt: true } },
      },
    });
    if (!lead) throw new NotFoundException('Lead não encontrado.');
    return lead;
  }

  async agenda(user: AuthenticatedUser, q: z.infer<typeof agendaQuerySchema>) {
    const items = await this.db.leadInteraction.findMany({
      where: {
        scheduledAt: { not: null, gte: q.from, lte: q.to },
        type: { in: ['VISIT', 'TASK'] },
        ...(q.includeDone ? {} : { done: false }),
        lead: { AND: [this.visibility(user), { stage: { in: OPEN } }] },
      },
      orderBy: { scheduledAt: 'asc' },
      take: 200,
      include: { lead: { select: { id: true, stage: true, assignedToName: true, customer: { select: { name: true, phone: true } }, vehicle: { select: { brand: true, model: true } }, interest: true } } },
    });
    const now = new Date();
    return items.map((i) => ({ ...i, overdue: !i.done && i.scheduledAt! < now }));
  }

  /** Indicadores do funil: leads do mês, conversão e origem. */
  async metrics(user: AuthenticatedUser) {
    const start = new Date();
    start.setDate(1);
    start.setHours(0, 0, 0, 0);
    const scope = this.visibility(user);
    const [created, won, lost, byStage, bySource] = await Promise.all([
      this.db.lead.count({ where: { AND: [scope, { createdAt: { gte: start } }] } }),
      this.db.lead.count({ where: { AND: [scope, { stage: 'WON', wonAt: { gte: start } }] } }),
      this.db.lead.count({ where: { AND: [scope, { stage: 'LOST', lostAt: { gte: start } }] } }),
      this.db.lead.groupBy({ by: ['stage'], where: { AND: [scope, { stage: { in: OPEN } }] }, _count: true }),
      this.db.lead.groupBy({ by: ['source'], where: { AND: [scope, { createdAt: { gte: start } }] }, _count: true, orderBy: { _count: { source: 'desc' } } }),
    ]);
    const closed = won + lost;
    return {
      createdThisMonth: created,
      wonThisMonth: won,
      lostThisMonth: lost,
      /** Ganhos ÷ (ganhos + perdidos) fechados no mês, em pontos-base. */
      conversionBps: closed ? Math.round((won * 10_000) / closed) : null,
      openByStage: Object.fromEntries(byStage.map((b) => [b.stage, b._count])),
      bySource: bySource.map((b) => ({ source: b.source, count: b._count })),
    };
  }

  // ---------- Escrita ----------
  async create(user: AuthenticatedUser, input: LeadInput) {
    assertBranchAccess(user, input.branchId);
    const assignee = await this.resolveAssignee(user, input.assignedToId);
    if (input.customerId && !(await this.db.customer.count({ where: { id: input.customerId } }))) throw new BadRequestException('Cliente inválido.');
    if (input.vehicleId && !(await this.db.vehicle.count({ where: { id: input.vehicleId } }))) throw new BadRequestException('Veículo inválido.');
    const companyId = user.companyId!;
    const branchId = input.branchId ?? (user.branchIds?.length === 1 ? user.branchIds[0] : null);

    return this.tenant.transaction(async (tx) => {
      const customerId =
        input.customerId ??
        (
          await tx.customer.create({
            data: { companyId, name: input.customer!.name, phone: input.customer!.phone?.replace(/\D/g, '') || null, email: input.customer!.email ?? null, createdById: user.id },
          })
        ).id;
      const lead = await tx.lead.create({
        data: {
          companyId,
          branchId,
          customerId,
          source: input.source,
          assignedToId: assignee.id,
          assignedToName: assignee.name,
          vehicleId: input.vehicleId ?? null,
          interest: input.interest,
          budgetCents: input.budgetCents ?? null,
          hasTradeIn: input.hasTradeIn,
          createdById: user.id,
          createdByName: user.name,
        },
      });
      await this.log(tx, user, lead.id, 'SYSTEM', `Lead criado${assignee.id !== user.id ? ` e atribuído a ${assignee.name}` : ''}.`);
      if (input.notes) await this.log(tx, user, lead.id, 'NOTE', input.notes);
      if (input.nextActionAt) {
        await this.log(tx, user, lead.id, 'TASK', 'Retornar contato', undefined, input.nextActionAt);
        await this.refreshNextAction(tx, lead.id);
      }
      await this.audit.log({ action: 'lead.created', entity: 'Lead', entityId: lead.id, after: { customerId, source: input.source, assignedTo: assignee.name } }, tx);
      return tx.lead.findFirstOrThrow({ where: { id: lead.id }, include: leadInclude });
    });
  }

  async update(user: AuthenticatedUser, id: string, input: z.infer<typeof updateLeadSchema>) {
    const lead = await this.findVisible(user, id);
    assertBranchAccess(user, input.branchId);
    let assignee: { id: string; name: string } | null = null;
    if (input.assignedToId !== undefined && input.assignedToId !== lead.assignedToId) {
      if (!user.permissions.includes(PERMISSIONS.CRM_ASSIGN)) throw new ForbiddenException('Você não pode redistribuir leads.');
      assignee = await this.resolveAssignee(user, input.assignedToId);
    }
    if (input.vehicleId && !(await this.db.vehicle.count({ where: { id: input.vehicleId } }))) throw new BadRequestException('Veículo inválido.');
    const { assignedToId: _a, nextActionAt, ...rest } = input;
    return this.tenant.transaction(async (tx) => {
      await tx.lead.update({
        where: { id },
        data: { ...rest, ...(assignee ? { assignedToId: assignee.id, assignedToName: assignee.name } : {}) },
      });
      if (assignee) {
        await this.log(tx, user, id, 'SYSTEM', `Lead transferido de ${lead.assignedToName ?? '—'} para ${assignee.name}.`);
        await this.audit.log({ action: 'lead.reassigned', entity: 'Lead', entityId: id, before: { assignedTo: lead.assignedToName }, after: { assignedTo: assignee.name } }, tx);
      }
      if (nextActionAt) {
        await this.log(tx, user, id, 'TASK', 'Retornar contato', undefined, nextActionAt);
        await this.refreshNextAction(tx, id);
      }
      return tx.lead.findFirstOrThrow({ where: { id }, include: leadInclude });
    });
  }

  async move(user: AuthenticatedUser, id: string, input: z.infer<typeof moveLeadSchema>) {
    const lead = await this.findVisible(user, id);
    if (lead.stage === 'WON') throw new BadRequestException('Este lead já virou venda. Para reabrir, cancele a venda.');
    return this.tenant.transaction(async (tx) => {
      const extra: Prisma.LeadUpdateInput =
        input.stage === 'LOST'
          ? { lostReason: input.lostReason, lostAt: new Date(), nextActionAt: null }
          : { lostReason: null, lostAt: null };
      await this.changeStage(tx, user, lead, input.stage as LeadStage, extra, input.stage === 'LOST' ? input.lostReason ?? undefined : undefined);
      if (input.stage === 'LOST') {
        // Encerra os agendamentos pendentes do lead perdido.
        await tx.leadInteraction.updateMany({ where: { leadId: id, done: false, scheduledAt: { not: null } }, data: { done: true, doneAt: new Date() } });
      }
      if (input.note) await this.log(tx, user, id, 'NOTE', input.note);
      await this.audit.log({ action: 'lead.stage_changed', entity: 'Lead', entityId: id, before: { stage: lead.stage }, after: { stage: input.stage, lostReason: input.lostReason } }, tx);
      return tx.lead.findFirstOrThrow({ where: { id }, include: leadInclude });
    });
  }

  async addInteraction(user: AuthenticatedUser, id: string, input: z.infer<typeof leadInteractionSchema>) {
    const lead = await this.findVisible(user, id);
    if (!OPEN.includes(lead.stage)) throw new BadRequestException('Reabra o lead para registrar novos contatos.');
    return this.tenant.transaction(async (tx) => {
      const interaction = await tx.leadInteraction.create({
        data: {
          companyId: user.companyId!,
          leadId: id,
          type: input.type,
          content: input.content ?? (input.type === 'VISIT' ? 'Visita agendada' : 'Retornar contato'),
          scheduledAt: input.scheduledAt ?? null,
          userId: user.id,
          userName: user.name,
        },
      });
      if (CONTACT_TYPES.includes(input.type)) {
        await tx.lead.update({ where: { id }, data: { lastInteractionAt: new Date() } });
        if (lead.stage === 'NEW' && input.type !== 'NOTE') await this.changeStage(tx, user, lead, 'IN_SERVICE');
      }
      if (input.type === 'VISIT' && STAGE_ORDER.indexOf(lead.stage) < STAGE_ORDER.indexOf('VISIT_SCHEDULED')) {
        await this.changeStage(tx, user, lead, 'VISIT_SCHEDULED');
      }
      if (input.scheduledAt) await this.refreshNextAction(tx, id);
      return interaction;
    });
  }

  async setInteractionDone(user: AuthenticatedUser, leadId: string, interactionId: string, done: boolean) {
    await this.findVisible(user, leadId);
    const i = await this.db.leadInteraction.findFirst({ where: { id: interactionId, leadId } });
    if (!i || !i.scheduledAt) throw new NotFoundException('Agendamento não encontrado.');
    return this.tenant.transaction(async (tx) => {
      const updated = await tx.leadInteraction.update({ where: { id: interactionId }, data: { done, doneAt: done ? new Date() : null } });
      if (done && i.type === 'VISIT') await tx.lead.update({ where: { id: leadId }, data: { lastInteractionAt: new Date() } });
      await this.refreshNextAction(tx, leadId);
      return updated;
    });
  }

  // ---------- Integração com vendas ----------
  /** Valida o lead informado ao criar uma proposta. */
  async assertLeadForSale(user: AuthenticatedUser, leadId: string) {
    const lead = await this.findVisible(user, leadId);
    if (!OPEN.includes(lead.stage)) throw new BadRequestException('O lead informado não está em aberto.');
    return lead;
  }

  async onSaleEvent(tx: Tx, user: AuthenticatedUser, leadId: string, event: 'proposal' | 'completed' | 'canceled', saleNumber: number) {
    const lead = await tx.lead.findFirst({ where: { id: leadId } });
    if (!lead) return;
    if (event === 'proposal') {
      await this.log(tx, user, leadId, 'SYSTEM', `Proposta de venda nº ${saleNumber} registrada.`, { saleNumber });
      if (STAGE_ORDER.indexOf(lead.stage) >= 0 && STAGE_ORDER.indexOf(lead.stage) < STAGE_ORDER.indexOf('PROPOSAL')) {
        await this.changeStage(tx, user, lead, 'PROPOSAL');
      }
    } else if (event === 'completed') {
      await this.changeStage(tx, user, lead, 'WON', { wonAt: new Date(), lostAt: null, lostReason: null, nextActionAt: null }, `venda nº ${saleNumber} concluída`);
      await tx.leadInteraction.updateMany({ where: { leadId, done: false, scheduledAt: { not: null } }, data: { done: true, doneAt: new Date() } });
    } else if (event === 'canceled' && lead.stage === 'WON') {
      await this.changeStage(tx, user, lead, 'NEGOTIATION', { wonAt: null }, `venda nº ${saleNumber} cancelada`);
    }
  }
}

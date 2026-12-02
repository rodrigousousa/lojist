import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PlanInput, CompanyStatus } from '@lojist/shared';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../common/audit.service';

@Injectable()
export class PlatformService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  listPlans() {
    return this.prisma.plan.findMany({
      orderBy: { priceCents: 'asc' },
      include: { _count: { select: { companies: true } } },
    });
  }

  async createPlan(input: PlanInput) {
    const plan = await this.prisma.plan.create({ data: input });
    await this.audit.log({ action: 'plan.created', entity: 'Plan', entityId: plan.id, companyId: null, after: plan });
    return plan;
  }

  async updatePlan(id: string, input: PlanInput) {
    const before = await this.prisma.plan.findUnique({ where: { id } });
    if (!before) throw new NotFoundException('Plano não encontrado.');
    const plan = await this.prisma.plan.update({ where: { id }, data: input });
    await this.audit.log({ action: 'plan.updated', entity: 'Plan', entityId: id, companyId: null, before, after: plan });
    return plan;
  }

  async listCompanies() {
    const companies = await this.prisma.company.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        plan: { select: { id: true, code: true, name: true } },
        _count: { select: { users: true, branches: true, vehicles: true, evaluations: true } },
      },
    });
    return companies;
  }

  async getCompany(id: string) {
    const company = await this.prisma.company.findUnique({
      where: { id },
      include: {
        plan: true,
        branches: { orderBy: { createdAt: 'asc' } },
        users: { select: { id: true, name: true, email: true, isActive: true, lastLoginAt: true, role: { select: { name: true } } } },
        _count: { select: { vehicles: true, evaluations: true } },
      },
    });
    if (!company) throw new NotFoundException('Empresa não encontrada.');
    return company;
  }

  async updateStatus(id: string, status: CompanyStatus, reason: string | null | undefined) {
    const before = await this.prisma.company.findUnique({ where: { id } });
    if (!before) throw new NotFoundException('Empresa não encontrada.');
    const company = await this.prisma.company.update({
      where: { id },
      data: { status, statusReason: reason ?? null },
    });
    await this.audit.log({
      action: 'company.status_changed',
      entity: 'Company',
      entityId: id,
      companyId: id,
      before: { status: before.status },
      after: { status, reason },
    });
    return company;
  }

  async changeCompanyPlan(id: string, planId: string) {
    const [company, plan] = await Promise.all([
      this.prisma.company.findUnique({ where: { id }, include: { _count: { select: { users: { where: { isActive: true } }, branches: { where: { isActive: true } } } } } }),
      this.prisma.plan.findUnique({ where: { id: planId } }),
    ]);
    if (!company) throw new NotFoundException('Empresa não encontrada.');
    if (!plan) throw new NotFoundException('Plano não encontrado.');
    if (company._count.users > plan.maxUsers || company._count.branches > plan.maxBranches) {
      throw new BadRequestException('A empresa possui mais usuários ou filiais ativas do que o plano permite.');
    }
    const updated = await this.prisma.company.update({ where: { id }, data: { planId } });
    await this.audit.log({ action: 'company.plan_changed', entity: 'Company', entityId: id, companyId: id, before: { planId: company.planId }, after: { planId } });
    return updated;
  }

  async stats() {
    const [byStatus, totalUsers, totalEvaluations] = await Promise.all([
      this.prisma.company.groupBy({ by: ['status'], _count: true }),
      this.prisma.user.count({ where: { companyId: { not: null }, isActive: true } }),
      this.prisma.vehicleEvaluation.count(),
    ]);
    return {
      companiesByStatus: Object.fromEntries(byStatus.map((s) => [s.status, s._count])),
      totalUsers,
      totalEvaluations,
    };
  }
}

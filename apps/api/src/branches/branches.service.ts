import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { BranchInput } from '@lojist/shared';
import { TenantPrisma } from '../prisma/tenant-prisma.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../common/audit.service';
import { AuthenticatedUser } from '../common/request-context';

@Injectable()
export class BranchesService {
  constructor(
    private readonly tenant: TenantPrisma,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  list() {
    return this.tenant.client.branch.findMany({
      orderBy: [{ isMain: 'desc' }, { name: 'asc' }],
      include: { _count: { select: { vehicles: true, userAccess: true } } },
    });
  }

  private async assertBranchLimit(companyId: string) {
    const company = await this.prisma.company.findUniqueOrThrow({ where: { id: companyId }, include: { plan: true } });
    const active = await this.tenant.client.branch.count({ where: { isActive: true } });
    if (active >= company.plan.maxBranches) {
      throw new ForbiddenException(`Seu plano permite até ${company.plan.maxBranches} filial(is) ativa(s). Faça upgrade para adicionar mais.`);
    }
  }

  async create(actor: AuthenticatedUser, input: BranchInput) {
    await this.assertBranchLimit(actor.companyId!);
    const branch = await this.tenant.client.branch.create({ data: { ...input, companyId: actor.companyId! } });
    await this.audit.log({ action: 'branch.created', entity: 'Branch', entityId: branch.id, after: branch });
    return branch;
  }

  async update(actor: AuthenticatedUser, id: string, input: BranchInput) {
    const before = await this.tenant.client.branch.findFirst({ where: { id } });
    if (!before) throw new NotFoundException('Filial não encontrada.');
    if (before.isMain && input.isActive === false) throw new BadRequestException('A filial matriz não pode ser desativada.');
    if (!before.isActive && input.isActive) await this.assertBranchLimit(actor.companyId!);
    if (before.isActive && input.isActive === false) {
      const active = await this.tenant.client.vehicle.count({ where: { branchId: id, status: { notIn: ['SOLD', 'WRITTEN_OFF'] } } });
      if (active > 0) throw new BadRequestException('Transfira os veículos em estoque antes de desativar a filial.');
    }
    const branch = await this.tenant.client.branch.update({ where: { id }, data: input });
    await this.audit.log({ action: 'branch.updated', entity: 'Branch', entityId: id, before, after: branch });
    return branch;
  }
}

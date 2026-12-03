import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DEFAULT_ROLES, SYSTEM_ROLE_KEYS, CreateCompanyInput } from '@lojist/shared';
import { PrismaService } from '../prisma/prisma.service';
import { hashPassword } from '../auth/auth.service';
import { AuditService } from '../common/audit.service';

/**
 * Cria uma nova concessionária completa: empresa, filial matriz, funções
 * padrão (Administrador, Gerente, Vendedor, Financeiro) e o usuário ADMIN.
 * A política de compra NÃO é criada automaticamente: o ADMIN define a sua.
 */
@Injectable()
export class ProvisioningService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async createCompany(input: CreateCompanyInput) {
    const plan = await this.prisma.plan.findUnique({ where: { id: input.planId } });
    if (!plan) throw new NotFoundException('Plano não encontrado.');
    const existing = await this.prisma.user.findUnique({ where: { email: input.admin.email } });
    if (existing) throw new ConflictException('Já existe um usuário com este e-mail.');

    const passwordHash = await hashPassword(input.admin.password);
    const trialEndsAt = plan.trialDays > 0 ? new Date(Date.now() + plan.trialDays * 86_400_000) : null;

    const company = await this.prisma.$transaction(async (tx) => {
      const company = await tx.company.create({
        data: {
          name: input.name,
          tradeName: input.tradeName,
          document: input.document,
          planId: plan.id,
          status: trialEndsAt ? 'TRIAL' : 'ACTIVE',
          trialEndsAt,
        },
      });
      await tx.branch.create({ data: { companyId: company.id, name: input.mainBranchName, isMain: true } });
      for (const role of DEFAULT_ROLES) {
        await tx.role.create({
          data: {
            companyId: company.id,
            key: role.key,
            name: role.name,
            description: role.description,
            permissions: role.permissions,
            isSystem: true,
          },
        });
      }
      const adminRole = await tx.role.findUniqueOrThrow({
        where: { companyId_key: { companyId: company.id, key: SYSTEM_ROLE_KEYS.ADMIN } },
      });
      const admin = await tx.user.create({
        data: {
          companyId: company.id,
          roleId: adminRole.id,
          name: input.admin.name,
          email: input.admin.email,
          passwordHash,
          allBranches: true,
        },
      });
      await this.audit.log(
        { action: 'company.created', entity: 'Company', entityId: company.id, companyId: company.id, after: { name: company.name, plan: plan.code, adminEmail: admin.email } },
        tx,
      );
      return company;
    });
    return company;
  }
}

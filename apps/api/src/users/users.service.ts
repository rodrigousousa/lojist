import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { CreateUserInput, PERMISSIONS, SYSTEM_ROLE_KEYS, UpdateUserInput } from '@lojist/shared';
import { TenantPrisma } from '../prisma/tenant-prisma.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../common/audit.service';
import { AuthenticatedUser } from '../common/request-context';
import { hashPassword } from '../auth/auth.service';

const userSelect = {
  id: true,
  name: true,
  email: true,
  isActive: true,
  allBranches: true,
  lastLoginAt: true,
  createdAt: true,
  role: { select: { id: true, key: true, name: true } },
  branches: { select: { branch: { select: { id: true, name: true } } } },
} as const;

/**
 * Regra anti-escalada: um usuário só pode atribuir uma função cujas
 * permissões ele próprio possui. A função Administrador só pode ser
 * atribuída por um Administrador.
 */
export function assertCanAssignRole(actor: AuthenticatedUser, role: { key: string | null; permissions: string[] }) {
  const actorIsAdmin = actor.roleKey === SYSTEM_ROLE_KEYS.ADMIN;
  if (role.key === SYSTEM_ROLE_KEYS.ADMIN && !actorIsAdmin) {
    throw new ForbiddenException('Somente o Administrador pode conceder a função Administrador.');
  }
  if (!actorIsAdmin && role.permissions.includes(PERMISSIONS.POLICY_MANAGE)) {
    throw new ForbiddenException('Somente o Administrador pode conceder acesso à política de compra.');
  }
  const missing = role.permissions.filter((p) => !actor.permissions.includes(p));
  if (missing.length > 0) {
    throw new ForbiddenException('Você não pode atribuir uma função com permissões que você não possui.');
  }
}

@Injectable()
export class UsersService {
  constructor(
    private readonly tenant: TenantPrisma,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private get db() {
    return this.tenant.client;
  }

  async list() {
    const users = await this.db.user.findMany({ select: userSelect, orderBy: { name: 'asc' } });
    return users.map(({ branches, ...u }) => ({ ...u, branches: branches.map((b) => b.branch) }));
  }

  private async loadRole(roleId: string) {
    const role = await this.db.role.findFirst({ where: { id: roleId } });
    if (!role) throw new BadRequestException('Função inválida.');
    return role;
  }

  private async validateBranches(branchIds: string[]) {
    if (branchIds.length === 0) return;
    const count = await this.db.branch.count({ where: { id: { in: branchIds } } });
    if (count !== new Set(branchIds).size) throw new BadRequestException('Filial inválida.');
  }

  private async assertUserLimit(companyId: string) {
    const company = await this.prisma.company.findUniqueOrThrow({ where: { id: companyId }, include: { plan: true } });
    const active = await this.db.user.count({ where: { isActive: true } });
    if (active >= company.plan.maxUsers) {
      throw new ForbiddenException(`Seu plano permite até ${company.plan.maxUsers} usuários ativos. Faça upgrade para adicionar mais.`);
    }
  }

  async create(actor: AuthenticatedUser, input: CreateUserInput) {
    const companyId = actor.companyId!;
    const role = await this.loadRole(input.roleId);
    assertCanAssignRole(actor, role);
    await this.validateBranches(input.branchIds);
    await this.assertUserLimit(companyId);
    if (await this.prisma.user.findUnique({ where: { email: input.email } })) {
      throw new ConflictException('Já existe um usuário com este e-mail.');
    }
    const allBranches = role.key === SYSTEM_ROLE_KEYS.ADMIN ? true : input.allBranches;
    if (!allBranches && input.branchIds.length === 0) {
      throw new BadRequestException('Selecione ao menos uma filial ou libere acesso a todas.');
    }

    const passwordHash = await hashPassword(input.password);
    const user = await this.tenant.transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          companyId,
          roleId: role.id,
          name: input.name,
          email: input.email,
          passwordHash,
          allBranches,
          branches: allBranches
            ? undefined
            : { create: input.branchIds.map((branchId) => ({ branchId, companyId })) },
        },
        select: userSelect,
      });
      await this.audit.log(
        { action: 'user.created', entity: 'User', entityId: user.id, after: { name: user.name, email: user.email, role: role.name, allBranches, branchIds: input.branchIds } },
        tx,
      );
      return user;
    });
    return user;
  }

  async update(actor: AuthenticatedUser, id: string, input: UpdateUserInput) {
    const target = await this.db.user.findFirst({ where: { id }, include: { role: true, branches: true } });
    if (!target) throw new NotFoundException('Usuário não encontrado.');
    const actorIsAdmin = actor.roleKey === SYSTEM_ROLE_KEYS.ADMIN;
    const targetIsAdmin = target.role?.key === SYSTEM_ROLE_KEYS.ADMIN;

    if (targetIsAdmin && !actorIsAdmin) throw new ForbiddenException('Somente o Administrador pode alterar outro Administrador.');
    if (id === actor.id && (input.isActive === false || (input.roleId && input.roleId !== target.roleId))) {
      throw new BadRequestException('Você não pode desativar ou alterar a função do seu próprio usuário.');
    }

    let newRole = target.role;
    if (input.roleId && input.roleId !== target.roleId) {
      newRole = await this.loadRole(input.roleId);
      assertCanAssignRole(actor, newRole);
    }
    // Não permitir que a empresa fique sem Administrador ativo.
    const losesAdmin = targetIsAdmin && (input.isActive === false || newRole?.key !== SYSTEM_ROLE_KEYS.ADMIN);
    if (losesAdmin) {
      const admins = await this.db.user.count({ where: { isActive: true, role: { key: SYSTEM_ROLE_KEYS.ADMIN } } });
      if (admins <= 1) throw new BadRequestException('A empresa precisa de pelo menos um Administrador ativo.');
    }
    if (input.isActive === true && !target.isActive) await this.assertUserLimit(actor.companyId!);
    if (input.branchIds) await this.validateBranches(input.branchIds);

    const allBranches = newRole?.key === SYSTEM_ROLE_KEYS.ADMIN ? true : (input.allBranches ?? target.allBranches);
    const branchIds = input.branchIds ?? target.branches.map((b) => b.branchId);
    if (!allBranches && branchIds.length === 0) {
      throw new BadRequestException('Selecione ao menos uma filial ou libere acesso a todas.');
    }

    const companyId = actor.companyId!;
    return this.tenant.transaction(async (tx) => {
      if (input.branchIds || allBranches !== target.allBranches) {
        await tx.userBranch.deleteMany({ where: { userId: id } });
        if (!allBranches) {
          await tx.userBranch.createMany({ data: branchIds.map((branchId) => ({ userId: id, branchId, companyId })) });
        }
      }
      const updated = await tx.user.update({
        where: { id },
        data: { name: input.name, roleId: newRole?.id, isActive: input.isActive, allBranches },
        select: userSelect,
      });
      if (input.isActive === false) {
        // Encerra imediatamente as sessões do usuário desativado.
        await this.prisma.refreshToken.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } });
      }
      const action = input.roleId && input.roleId !== target.roleId ? 'user.role_changed' : input.isActive === false ? 'user.deactivated' : 'user.updated';
      await this.audit.log(
        {
          action,
          entity: 'User',
          entityId: id,
          before: { name: target.name, role: target.role?.name, isActive: target.isActive, allBranches: target.allBranches, branchIds: target.branches.map((b) => b.branchId) },
          after: { name: updated.name, role: updated.role?.name, isActive: updated.isActive, allBranches, branchIds: allBranches ? [] : branchIds },
        },
        tx,
      );
      return updated;
    });
  }
}

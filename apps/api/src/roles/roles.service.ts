import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PERMISSIONS, RoleInput, SYSTEM_ROLE_KEYS } from '@lojist/shared';
import { TenantPrisma } from '../prisma/tenant-prisma.service';
import { AuditService } from '../common/audit.service';
import { AuthenticatedUser } from '../common/request-context';

@Injectable()
export class RolesService {
  constructor(
    private readonly tenant: TenantPrisma,
    private readonly audit: AuditService,
  ) {}

  list() {
    return this.tenant.client.role.findMany({
      orderBy: [{ isSystem: 'desc' }, { name: 'asc' }],
      include: { _count: { select: { users: true } } },
    });
  }

  private assertCanGrant(actor: AuthenticatedUser, permissions: string[], previous: string[] = []) {
    const actorIsAdmin = actor.roleKey === SYSTEM_ROLE_KEYS.ADMIN;
    const added = permissions.filter((p) => !previous.includes(p));
    const removed = previous.filter((p) => !permissions.includes(p));
    if (!actorIsAdmin && [...added, ...removed].includes(PERMISSIONS.POLICY_MANAGE)) {
      throw new ForbiddenException('Somente o Administrador pode conceder ou remover acesso à política de compra.');
    }
    if (added.some((p) => !actor.permissions.includes(p))) {
      throw new ForbiddenException('Você não pode conceder permissões que você não possui.');
    }
  }

  async create(actor: AuthenticatedUser, input: RoleInput) {
    this.assertCanGrant(actor, input.permissions);
    const role = await this.tenant.client.role.create({
      data: { companyId: actor.companyId!, name: input.name, description: input.description, permissions: input.permissions },
    });
    await this.audit.log({ action: 'role.created', entity: 'Role', entityId: role.id, after: { name: role.name, permissions: role.permissions } });
    return role;
  }

  async update(actor: AuthenticatedUser, id: string, input: RoleInput) {
    const role = await this.tenant.client.role.findFirst({ where: { id } });
    if (!role) throw new NotFoundException('Função não encontrada.');
    if (role.key === SYSTEM_ROLE_KEYS.ADMIN) {
      throw new BadRequestException('A função Administrador possui todas as permissões e não pode ser alterada.');
    }
    if (role.id === actor.roleId) throw new BadRequestException('Você não pode alterar a sua própria função.');
    this.assertCanGrant(actor, input.permissions, role.permissions);
    const updated = await this.tenant.client.role.update({
      where: { id },
      data: {
        name: role.isSystem ? role.name : input.name,
        description: input.description,
        permissions: input.permissions,
      },
    });
    await this.audit.log({
      action: 'role.permissions_changed',
      entity: 'Role',
      entityId: id,
      before: { name: role.name, permissions: role.permissions },
      after: { name: updated.name, permissions: updated.permissions },
    });
    return updated;
  }

  async remove(id: string) {
    const role = await this.tenant.client.role.findFirst({ where: { id }, include: { _count: { select: { users: true } } } });
    if (!role) throw new NotFoundException('Função não encontrada.');
    if (role.isSystem) throw new BadRequestException('Funções padrão do sistema não podem ser excluídas.');
    if (role._count.users > 0) throw new BadRequestException('Existem usuários com esta função. Altere-os antes de excluir.');
    await this.tenant.client.role.delete({ where: { id } });
    await this.audit.log({ action: 'role.deleted', entity: 'Role', entityId: id, before: { name: role.name, permissions: role.permissions } });
  }
}

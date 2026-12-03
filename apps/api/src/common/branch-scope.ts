import { ForbiddenException } from '@nestjs/common';
import { AuthenticatedUser } from './request-context';

/** Filtro Prisma por filiais acessíveis ao usuário (vazio = todas). */
export function branchFilter(user: AuthenticatedUser, field = 'branchId'): Record<string, unknown> {
  if (user.branchIds === null) return {};
  return { [field]: { in: user.branchIds } };
}

export function assertBranchAccess(user: AuthenticatedUser, branchId: string | null | undefined) {
  if (!branchId || user.branchIds === null) return;
  if (!user.branchIds.includes(branchId)) {
    throw new ForbiddenException('Você não tem acesso a esta filial.');
  }
}

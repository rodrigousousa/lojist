import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { ALL_PERMISSIONS, SYSTEM_ROLE_KEYS } from '@lojist/shared';
import { PrismaService } from '../prisma/prisma.service';
import {
  ALLOW_INACTIVE_SUBSCRIPTION,
  ANY_AUTHENTICATED,
  IS_PUBLIC,
  PERMISSIONS_KEY,
  PLATFORM_ONLY,
} from './decorators';
import { AuthenticatedUser, RequestContext } from './request-context';
import { subscriptionState } from './subscription';

export interface AccessTokenPayload {
  sub: string;
}

/**
 * Guard global. Ordem das verificações:
 *  1. Rota pública? libera.
 *  2. Token JWT válido e usuário ativo (consultado no banco a cada requisição,
 *     para que desativações e mudanças de permissão tenham efeito imediato).
 *  3. Separação plataforma × concessionária.
 *  4. Assinatura da empresa ativa.
 *  5. Permissões exigidas pela rota.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  private meta<T>(key: string, ctx: ExecutionContext): T | undefined {
    return this.reflector.getAllAndOverride<T>(key, [ctx.getHandler(), ctx.getClass()]);
  }

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    if (this.meta<boolean>(IS_PUBLIC, ctx)) return true;

    const req = ctx.switchToHttp().getRequest();
    const header: string | undefined = req.headers.authorization;
    const token = header?.startsWith('Bearer ') ? header.slice(7) : undefined;
    if (!token) throw new UnauthorizedException('Sessão não encontrada. Faça login novamente.');

    let payload: AccessTokenPayload;
    try {
      payload = await this.jwt.verifyAsync<AccessTokenPayload>(token);
    } catch {
      throw new UnauthorizedException('Sessão expirada. Faça login novamente.');
    }

    const dbUser = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      include: {
        role: true,
        company: { include: { plan: true } },
        branches: { select: { branchId: true } },
      },
    });
    if (!dbUser || !dbUser.isActive) throw new UnauthorizedException('Usuário inativo ou inexistente.');

    const isAdminRole = dbUser.role?.key === SYSTEM_ROLE_KEYS.ADMIN;
    const user: AuthenticatedUser = {
      id: dbUser.id,
      name: dbUser.name,
      email: dbUser.email,
      companyId: dbUser.companyId,
      platformRole: dbUser.platformRole,
      roleId: dbUser.roleId,
      roleKey: dbUser.role?.key ?? null,
      roleName: dbUser.role?.name ?? null,
      // A função ADMIN sempre possui todas as permissões, inclusive as criadas no futuro.
      permissions: isAdminRole ? [...ALL_PERMISSIONS] : (dbUser.role?.permissions ?? []),
      branchIds: isAdminRole || dbUser.allBranches ? null : dbUser.branches.map((b) => b.branchId),
    };
    req.user = user;
    const store = RequestContext.store();
    if (store) store.user = user;

    const platformOnly = this.meta<boolean>(PLATFORM_ONLY, ctx);
    const anyAuthenticated = this.meta<boolean>(ANY_AUTHENTICATED, ctx);
    const isPlatformUser = user.platformRole === 'SUPER_ADMIN';

    if (platformOnly) {
      if (!isPlatformUser) throw new ForbiddenException('Área restrita à administração da plataforma.');
      return true;
    }
    if (anyAuthenticated && isPlatformUser) return true;

    // Daqui em diante: rotas de concessionária.
    if (!user.companyId || !dbUser.company) {
      throw new ForbiddenException('Esta área é exclusiva de usuários de concessionárias.');
    }

    if (!this.meta<boolean>(ALLOW_INACTIVE_SUBSCRIPTION, ctx)) {
      const state = subscriptionState(dbUser.company);
      if (!state.canOperate) {
        throw new HttpException(
          { statusCode: HttpStatus.PAYMENT_REQUIRED, code: 'SUBSCRIPTION_INACTIVE', message: state.message },
          HttpStatus.PAYMENT_REQUIRED,
        );
      }
    }

    const required = this.meta<string[]>(PERMISSIONS_KEY, ctx) ?? [];
    const missing = required.filter((p) => !user.permissions.includes(p));
    if (missing.length > 0) {
      throw new ForbiddenException('Você não tem permissão para realizar esta operação.');
    }
    return true;
  }
}

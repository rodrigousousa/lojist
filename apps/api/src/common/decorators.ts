import { SetMetadata, createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Permission } from '@lojist/shared';
import { AuthenticatedUser } from './request-context';

export const IS_PUBLIC = 'lojist:public';
export const PERMISSIONS_KEY = 'lojist:permissions';
export const PLATFORM_ONLY = 'lojist:platform';
export const ALLOW_INACTIVE_SUBSCRIPTION = 'lojist:allow-inactive';
export const ANY_AUTHENTICATED = 'lojist:any-authenticated';

/** Rota sem autenticação. */
export const Public = () => SetMetadata(IS_PUBLIC, true);

/** Exige TODAS as permissões listadas (usuário de concessionária). */
export const RequirePermissions = (...perms: Permission[]) => SetMetadata(PERMISSIONS_KEY, perms);

/** Rota exclusiva do Super Administrador da plataforma (Ralyze Tech). */
export const PlatformOnly = () => SetMetadata(PLATFORM_ONLY, true);

/** Rota acessível por qualquer usuário autenticado (tenant ou plataforma). */
export const AnyAuthenticated = () => SetMetadata(ANY_AUTHENTICATED, true);

/** Permite acesso mesmo com assinatura suspensa/vencida (ex.: /auth/me). */
export const AllowInactiveSubscription = () => SetMetadata(ALLOW_INACTIVE_SUBSCRIPTION, true);

export const CurrentUser = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): AuthenticatedUser => ctx.switchToHttp().getRequest().user,
);

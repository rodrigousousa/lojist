import { Injectable, UnauthorizedException, BadRequestException, Inject } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { APP_CONFIG, AppConfig } from '../config';
import { AuditService } from '../common/audit.service';
import { AuthenticatedUser, RequestContext } from '../common/request-context';
import { subscriptionState } from '../common/subscription';

const MAX_FAILED_LOGINS = 5;
const LOCK_MINUTES = 15;
const BCRYPT_ROUNDS = 12;
// Hash fixo usado quando o e-mail não existe, para igualar o tempo de resposta.
const DUMMY_HASH = bcrypt.hashSync('lojist-dummy-password', BCRYPT_ROUNDS);

export function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

export async function hashPassword(password: string) {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export interface SessionTokens {
  accessToken: string;
  refreshToken: string;
  refreshExpiresAt: Date;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly audit: AuditService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async login(email: string, password: string, meta: { ip?: string; userAgent?: string }) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    const invalid = new UnauthorizedException('E-mail ou senha inválidos.');

    if (!user) {
      await bcrypt.compare(password, DUMMY_HASH);
      throw invalid;
    }
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw new UnauthorizedException(
        'Acesso temporariamente bloqueado por excesso de tentativas. Tente novamente em alguns minutos.',
      );
    }
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      const failed = user.failedLogins + 1;
      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          failedLogins: failed >= MAX_FAILED_LOGINS ? 0 : failed,
          lockedUntil: failed >= MAX_FAILED_LOGINS ? new Date(Date.now() + LOCK_MINUTES * 60_000) : null,
        },
      });
      if (failed >= MAX_FAILED_LOGINS) {
        await this.audit.log({ action: 'auth.locked', entity: 'User', entityId: user.id, companyId: user.companyId });
      }
      throw invalid;
    }
    if (!user.isActive) throw new UnauthorizedException('Usuário desativado. Procure o administrador da empresa.');

    await this.prisma.user.update({
      where: { id: user.id },
      data: { failedLogins: 0, lockedUntil: null, lastLoginAt: new Date() },
    });
    return this.issueTokens(user.id, randomUUID(), meta);
  }

  private async issueTokens(userId: string, familyId: string, meta: { ip?: string; userAgent?: string }): Promise<SessionTokens> {
    const accessToken = await this.jwt.signAsync({ sub: userId });
    const refreshToken = randomBytes(48).toString('base64url');
    const refreshExpiresAt = new Date(Date.now() + this.config.refreshTtlDays * 86_400_000);
    await this.prisma.refreshToken.create({
      data: {
        userId,
        familyId,
        tokenHash: hashToken(refreshToken),
        expiresAt: refreshExpiresAt,
        ip: meta.ip,
        userAgent: meta.userAgent?.slice(0, 300),
      },
    });
    return { accessToken, refreshToken, refreshExpiresAt };
  }

  /**
   * Rotação de refresh token: cada uso gera um novo token e revoga o anterior.
   * Se um token já revogado for reutilizado (possível roubo), toda a família
   * de sessões é revogada.
   */
  async refresh(refreshToken: string, meta: { ip?: string; userAgent?: string }) {
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: hashToken(refreshToken) },
      include: { user: true },
    });
    const invalid = new UnauthorizedException('Sessão expirada. Faça login novamente.');
    if (!stored) throw invalid;

    if (stored.revokedAt) {
      await this.prisma.refreshToken.updateMany({
        where: { familyId: stored.familyId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await this.audit.log({
        action: 'auth.refresh_reuse_detected',
        entity: 'User',
        entityId: stored.userId,
        companyId: stored.user.companyId,
      });
      throw invalid;
    }
    if (stored.expiresAt < new Date() || !stored.user.isActive) throw invalid;

    // Revogação condicional evita que duas requisições simultâneas usem o mesmo token.
    const { count } = await this.prisma.refreshToken.updateMany({
      where: { id: stored.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (count === 0) throw invalid;
    return this.issueTokens(stored.userId, stored.familyId, meta);
  }

  async logout(refreshToken: string | undefined) {
    if (!refreshToken) return;
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash: hashToken(refreshToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async changePassword(user: AuthenticatedUser, currentPassword: string, newPassword: string) {
    const db = await this.prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    if (!(await bcrypt.compare(currentPassword, db.passwordHash))) {
      throw new BadRequestException('A senha atual está incorreta.');
    }
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(newPassword) } }),
      // Encerra as demais sessões após a troca de senha.
      this.prisma.refreshToken.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } }),
    ]);
    await this.audit.log({ action: 'auth.password_changed', entity: 'User', entityId: user.id });
  }

  /** Dados da sessão para o frontend: usuário, empresa, assinatura e permissões. */
  async me(user: AuthenticatedUser) {
    const company = user.companyId
      ? await this.prisma.company.findUnique({ where: { id: user.companyId }, include: { plan: true } })
      : null;
    const branches = user.companyId
      ? await this.prisma.branch.findMany({
          where: {
            companyId: user.companyId,
            isActive: true,
            ...(user.branchIds === null ? {} : { id: { in: user.branchIds } }),
          },
          select: { id: true, name: true, isMain: true },
          orderBy: [{ isMain: 'desc' }, { name: 'asc' }],
        })
      : [];
    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        platformRole: user.platformRole,
        role: user.roleId ? { id: user.roleId, key: user.roleKey, name: user.roleName } : null,
        permissions: user.permissions,
        allBranches: user.branchIds === null,
      },
      company: company
        ? {
            id: company.id,
            name: company.tradeName || company.name,
            status: company.status,
            trialEndsAt: company.trialEndsAt,
            plan: { code: company.plan.code, name: company.plan.name },
            subscription: subscriptionState(company),
          }
        : null,
      branches,
    };
  }

  currentMeta() {
    const s = RequestContext.store();
    return { ip: s?.ip, userAgent: s?.userAgent };
  }
}

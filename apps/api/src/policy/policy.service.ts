import { BadRequestException, Injectable } from '@nestjs/common';
import { PurchasePolicyInput, validatePolicyRule } from '@lojist/shared';
import { TenantPrisma } from '../prisma/tenant-prisma.service';
import { AuditService } from '../common/audit.service';
import { AuthenticatedUser } from '../common/request-context';

/**
 * Política de compra da concessionária.
 *
 * Políticas nunca são editadas: cada alteração gera uma nova versão e marca a
 * anterior como substituída. Assim, uma avaliação antiga sempre mostra a
 * regra vigente no momento em que foi feita.
 */
@Injectable()
export class PolicyService {
  constructor(
    private readonly tenant: TenantPrisma,
    private readonly audit: AuditService,
  ) {}

  current() {
    return this.tenant.client.purchasePolicy.findFirst({ where: { isCurrent: true } });
  }

  history() {
    return this.tenant.client.purchasePolicy.findMany({
      orderBy: { version: 'desc' },
      include: { _count: { select: { evaluations: true } } },
    });
  }

  async update(actor: AuthenticatedUser, input: PurchasePolicyInput) {
    const rule = {
      marginType: input.marginType,
      minDiscountCents: input.marginType === 'FIXED' ? input.minDiscountCents! : null,
      minDiscountBps: input.marginType === 'PERCENT' ? input.minDiscountBps! : null,
    };
    const error = validatePolicyRule(rule);
    if (error) throw new BadRequestException(error);

    return this.tenant.transaction(async (tx) => {
      const previous = await tx.purchasePolicy.findFirst({ where: { isCurrent: true } });
      const last = await tx.purchasePolicy.findFirst({ orderBy: { version: 'desc' }, select: { version: true } });
      if (previous) {
        await tx.purchasePolicy.update({
          where: { id: previous.id },
          data: { isCurrent: false, supersededAt: new Date() },
        });
      }
      const policy = await tx.purchasePolicy.create({
        data: {
          companyId: actor.companyId!,
          version: (last?.version ?? 0) + 1,
          ...rule,
          notes: input.notes,
          isCurrent: true,
          createdById: actor.id,
          createdByName: actor.name,
        },
      });
      await this.audit.log(
        {
          action: 'policy.updated',
          entity: 'PurchasePolicy',
          entityId: policy.id,
          before: previous
            ? { version: previous.version, marginType: previous.marginType, minDiscountCents: previous.minDiscountCents, minDiscountBps: previous.minDiscountBps }
            : null,
          after: { version: policy.version, ...rule, notes: input.notes },
        },
        tx,
      );
      return policy;
    });
  }
}

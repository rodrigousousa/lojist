import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RequestContext } from './request-context';

export interface AuditEntry {
  action: string;
  entity: string;
  entityId?: string | null;
  before?: unknown;
  after?: unknown;
  /** Sobrescreve a empresa do contexto (usado por ações da plataforma). */
  companyId?: string | null;
}

function toJson(v: unknown): Prisma.InputJsonValue | undefined {
  if (v === undefined || v === null) return undefined;
  return JSON.parse(JSON.stringify(v));
}

/**
 * Trilha de auditoria. Registra quem fez o quê, quando e de onde.
 * Aceita um cliente de transação para gravar junto com a operação auditada.
 */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);
  constructor(private readonly prisma: PrismaService) {}

  async log(entry: AuditEntry, tx?: Prisma.TransactionClient) {
    const store = RequestContext.store();
    const user = store?.user;
    const client = tx ?? this.prisma;
    try {
      await client.auditLog.create({
        data: {
          companyId: entry.companyId !== undefined ? entry.companyId : (user?.companyId ?? null),
          userId: user?.id ?? null,
          userName: user?.name ?? null,
          action: entry.action,
          entity: entry.entity,
          entityId: entry.entityId ?? null,
          before: toJson(entry.before),
          after: toJson(entry.after),
          ip: store?.ip ?? null,
        },
      });
    } catch (err) {
      // Dentro de transação o erro deve abortar a operação; fora dela, apenas registra.
      if (tx) throw err;
      this.logger.error(`Falha ao gravar auditoria ${entry.action}`, err as Error);
    }
  }
}

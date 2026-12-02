import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PERMISSIONS, auditListQuerySchema } from '@lojist/shared';
import { createZodDto } from 'nestjs-zod';
import { RequirePermissions } from '../common/decorators';
import { TenantPrisma } from '../prisma/tenant-prisma.service';
import { paginate } from '../common/pagination';

class AuditQueryDto extends createZodDto(auditListQuerySchema) {}

@ApiTags('Auditoria')
@ApiBearerAuth()
@Controller('audit-logs')
export class AuditController {
  constructor(private readonly tenant: TenantPrisma) {}

  @RequirePermissions(PERMISSIONS.AUDIT_VIEW)
  @Get()
  async list(@Query() q: AuditQueryDto) {
    const where = {
      entity: q.entity,
      action: q.action ? { startsWith: q.action } : undefined,
      entityId: q.entityId,
      userId: q.userId,
      createdAt: q.from || q.to ? { gte: q.from, lte: q.to } : undefined,
    };
    const [items, total] = await Promise.all([
      this.tenant.client.auditLog.findMany({ where, orderBy: { createdAt: 'desc' }, ...paginate(q.page, q.pageSize) }),
      this.tenant.client.auditLog.count({ where }),
    ]);
    return { items, total, page: q.page, pageSize: q.pageSize };
  }
}

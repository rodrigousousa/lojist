import { Body, Controller, Get, NotFoundException, Param, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { createZodDto } from 'nestjs-zod';
import { Prisma } from '@prisma/client';
import { PERMISSIONS, customerListQuerySchema, customerSchema } from '@lojist/shared';
import { CurrentUser, RequirePermissions } from '../common/decorators';
import { AuthenticatedUser } from '../common/request-context';
import { TenantPrisma } from '../prisma/tenant-prisma.service';
import { AuditService } from '../common/audit.service';
import { paginate } from '../common/pagination';

class CustomerDto extends createZodDto(customerSchema) {}
class CustomerQueryDto extends createZodDto(customerListQuerySchema) {}

/**
 * Cadastro de clientes (compradores). O CRM completo — interações, agenda e
 * funil — será construído sobre este cadastro.
 */
@ApiTags('Clientes')
@ApiBearerAuth()
@Controller('customers')
export class CustomersController {
  constructor(
    private readonly tenant: TenantPrisma,
    private readonly audit: AuditService,
  ) {}

  @RequirePermissions(PERMISSIONS.CUSTOMERS_VIEW)
  @Get()
  async list(@Query() q: CustomerQueryDto) {
    const s = q.search?.trim();
    const digits = s?.replace(/\D/g, '');
    const where: Prisma.CustomerWhereInput = s
      ? {
          OR: [
            { name: { contains: s, mode: 'insensitive' } },
            { email: { contains: s, mode: 'insensitive' } },
            ...(digits ? [{ document: { contains: digits } }, { phone: { contains: digits } }] : []),
          ],
        }
      : {};
    const [items, total] = await Promise.all([
      this.tenant.client.customer.findMany({ where, orderBy: { name: 'asc' }, ...paginate(q.page, q.pageSize), include: { _count: { select: { sales: true } } } }),
      this.tenant.client.customer.count({ where }),
    ]);
    return { items, total, page: q.page, pageSize: q.pageSize };
  }

  @RequirePermissions(PERMISSIONS.CUSTOMERS_VIEW)
  @Get(':id')
  async get(@Param('id') id: string) {
    const c = await this.tenant.client.customer.findFirst({
      where: { id },
      include: { sales: { orderBy: { createdAt: 'desc' }, select: { id: true, number: true, status: true, priceCents: true, createdAt: true, vehicle: { select: { brand: true, model: true, plate: true } } } } },
    });
    if (!c) throw new NotFoundException('Cliente não encontrado.');
    return c;
  }

  private normalize(dto: CustomerDto) {
    return { ...dto, document: dto.document?.replace(/\D/g, '') || null, phone: dto.phone?.replace(/\D/g, '') || null };
  }

  @RequirePermissions(PERMISSIONS.CUSTOMERS_MANAGE)
  @Post()
  async create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CustomerDto) {
    const c = await this.tenant.client.customer.create({ data: { ...this.normalize(dto), companyId: user.companyId!, createdById: user.id } });
    await this.audit.log({ action: 'customer.created', entity: 'Customer', entityId: c.id, after: { name: c.name } });
    return c;
  }

  @RequirePermissions(PERMISSIONS.CUSTOMERS_MANAGE)
  @Put(':id')
  async update(@Param('id') id: string, @Body() dto: CustomerDto) {
    const before = await this.tenant.client.customer.findFirst({ where: { id } });
    if (!before) throw new NotFoundException('Cliente não encontrado.');
    const c = await this.tenant.client.customer.update({ where: { id }, data: this.normalize(dto) });
    await this.audit.log({ action: 'customer.updated', entity: 'Customer', entityId: id, before: { name: before.name, phone: before.phone, email: before.email }, after: { name: c.name, phone: c.phone, email: c.email } });
    return c;
  }
}

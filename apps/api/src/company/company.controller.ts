import { Body, Controller, Get, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '@lojist/shared';
import { CurrentUser, RequirePermissions } from '../common/decorators';
import { CompanySettingsDto } from '../common/dto';
import { AuthenticatedUser } from '../common/request-context';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../common/audit.service';

const companySelect = {
  id: true, name: true, tradeName: true, document: true, phone: true, email: true,
  status: true, trialEndsAt: true, plan: { select: { name: true, maxUsers: true, maxBranches: true } },
} as const;

/** Dados da própria concessionária. O id vem sempre do usuário autenticado. */
@ApiTags('Empresa')
@ApiBearerAuth()
@Controller('company')
export class CompanyController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  @RequirePermissions(PERMISSIONS.COMPANY_SETTINGS)
  @Get()
  get(@CurrentUser() user: AuthenticatedUser) {
    return this.prisma.company.findUniqueOrThrow({ where: { id: user.companyId! }, select: companySelect });
  }

  @RequirePermissions(PERMISSIONS.COMPANY_SETTINGS)
  @Put()
  async update(@CurrentUser() user: AuthenticatedUser, @Body() dto: CompanySettingsDto) {
    const before = await this.prisma.company.findUniqueOrThrow({ where: { id: user.companyId! }, select: companySelect });
    const after = await this.prisma.company.update({ where: { id: user.companyId! }, data: dto, select: companySelect });
    await this.audit.log({ action: 'company.updated', entity: 'Company', entityId: user.companyId, before, after });
    return after;
  }
}

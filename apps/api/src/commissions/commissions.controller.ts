import { Body, Controller, Delete, Get, HttpCode, Param, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { createZodDto } from 'nestjs-zod';
import { PERMISSIONS, commissionListQuerySchema, commissionRuleSchema } from '@lojist/shared';
import { CurrentUser, RequirePermissions } from '../common/decorators';
import { AuthenticatedUser } from '../common/request-context';
import { CommissionsService } from './commissions.service';

class RuleDto extends createZodDto(commissionRuleSchema) {}
class CommissionQueryDto extends createZodDto(commissionListQuerySchema) {}

@ApiTags('Comissões')
@ApiBearerAuth()
@Controller('commissions')
export class CommissionsController {
  constructor(private readonly commissions: CommissionsService) {}

  /** Cada usuário vê as próprias comissões; com permissão, as de toda a equipe. */
  @Get()
  list(@CurrentUser() user: AuthenticatedUser, @Query() q: CommissionQueryDto) {
    return this.commissions.list(user, q);
  }

  @RequirePermissions(PERMISSIONS.COMMISSIONS_MANAGE)
  @Get('rules')
  rules() {
    return this.commissions.rules();
  }

  @RequirePermissions(PERMISSIONS.COMMISSIONS_MANAGE)
  @Put('rules')
  upsert(@CurrentUser() user: AuthenticatedUser, @Body() dto: RuleDto) {
    return this.commissions.upsertRule(user, dto);
  }

  @RequirePermissions(PERMISSIONS.COMMISSIONS_MANAGE)
  @Delete('rules/users/:userId')
  @HttpCode(204)
  remove(@CurrentUser() user: AuthenticatedUser, @Param('userId') userId: string) {
    return this.commissions.removeOverride(user, userId);
  }
}

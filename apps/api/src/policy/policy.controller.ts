import { Body, Controller, ForbiddenException, Get, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '@lojist/shared';
import { CurrentUser, RequirePermissions } from '../common/decorators';
import { PurchasePolicyDto } from '../common/dto';
import { AuthenticatedUser } from '../common/request-context';
import { PolicyService } from './policy.service';

@ApiTags('Política de compra')
@ApiBearerAuth()
@Controller('purchase-policy')
export class PolicyController {
  constructor(private readonly policy: PolicyService) {}

  /** Política vigente. Disponível para quem avalia veículos ou visualiza a política. */
  @Get()
  async current(@CurrentUser() user: AuthenticatedUser) {
    this.policyReadable(user);
    return { policy: await this.policy.current() };
  }

  @RequirePermissions(PERMISSIONS.POLICY_VIEW)
  @Get('history')
  history() {
    return this.policy.history();
  }

  @RequirePermissions(PERMISSIONS.POLICY_MANAGE)
  @Put()
  update(@CurrentUser() user: AuthenticatedUser, @Body() dto: PurchasePolicyDto) {
    return this.policy.update(user, dto);
  }

  private policyReadable(user: AuthenticatedUser) {
    const ok = [PERMISSIONS.POLICY_VIEW, PERMISSIONS.EVALUATIONS_CREATE].some((p) => user.permissions.includes(p));
    if (!ok) {
      throw new ForbiddenException('Você não tem permissão para visualizar a política de compra.');
    }
  }
}

import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { createZodDto } from 'nestjs-zod';
import {
  PERMISSIONS,
  cashFlowQuerySchema,
  entryListQuerySchema,
  financialCategorySchema,
  financialEntrySchema,
  payEntrySchema,
  updateFinancialEntrySchema,
} from '@lojist/shared';
import { CurrentUser, RequirePermissions } from '../common/decorators';
import { AuthenticatedUser } from '../common/request-context';
import { FinanceService } from './finance.service';

class EntryDto extends createZodDto(financialEntrySchema) {}
class UpdateEntryDto extends createZodDto(updateFinancialEntrySchema) {}
class PayDto extends createZodDto(payEntrySchema) {}
class EntryQueryDto extends createZodDto(entryListQuerySchema) {}
class CategoryDto extends createZodDto(financialCategorySchema) {}
class CashFlowQueryDto extends createZodDto(cashFlowQuerySchema) {}

@ApiTags('Financeiro')
@ApiBearerAuth()
@Controller('finance')
export class FinanceController {
  constructor(private readonly finance: FinanceService) {}

  @RequirePermissions(PERMISSIONS.FINANCE_VIEW)
  @Get('entries')
  list(@CurrentUser() user: AuthenticatedUser, @Query() q: EntryQueryDto) {
    return this.finance.list(user, q);
  }

  @RequirePermissions(PERMISSIONS.FINANCE_MANAGE)
  @Post('entries')
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: EntryDto) {
    return this.finance.create(user, dto);
  }

  @RequirePermissions(PERMISSIONS.FINANCE_MANAGE)
  @Patch('entries/:id')
  update(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: UpdateEntryDto) {
    return this.finance.update(user, id, dto);
  }

  @RequirePermissions(PERMISSIONS.FINANCE_MANAGE)
  @Post('entries/:id/pay')
  @HttpCode(200)
  pay(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: PayDto) {
    return this.finance.pay(user, id, dto);
  }

  @RequirePermissions(PERMISSIONS.FINANCE_MANAGE)
  @Post('entries/:id/reopen')
  @HttpCode(200)
  reopen(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.finance.reopen(user, id);
  }

  @RequirePermissions(PERMISSIONS.FINANCE_MANAGE)
  @Post('entries/:id/cancel')
  @HttpCode(204)
  cancel(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.finance.cancel(user, id);
  }

  @RequirePermissions(PERMISSIONS.FINANCE_VIEW)
  @Get('categories')
  categories(@CurrentUser() user: AuthenticatedUser) {
    return this.finance.listCategories(user);
  }

  @RequirePermissions(PERMISSIONS.FINANCE_MANAGE)
  @Post('categories')
  createCategory(@CurrentUser() user: AuthenticatedUser, @Body() dto: CategoryDto) {
    return this.finance.createCategory(user, dto);
  }

  @RequirePermissions(PERMISSIONS.FINANCE_VIEW)
  @Get('summary')
  summary(@CurrentUser() user: AuthenticatedUser) {
    return this.finance.summary(user);
  }

  @RequirePermissions(PERMISSIONS.FINANCE_VIEW)
  @Get('cash-flow')
  cashFlow(@CurrentUser() user: AuthenticatedUser, @Query() q: CashFlowQueryDto) {
    return this.finance.cashFlow(user, q);
  }
}

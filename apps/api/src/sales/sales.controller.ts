import { Body, Controller, Get, HttpCode, Param, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { createZodDto } from 'nestjs-zod';
import { PERMISSIONS, cancelSaleSchema, saleListQuerySchema, saleSchema } from '@lojist/shared';
import { CurrentUser, RequirePermissions } from '../common/decorators';
import { AuthenticatedUser } from '../common/request-context';
import { SalesService } from './sales.service';

class SaleDto extends createZodDto(saleSchema) {}
class SaleQueryDto extends createZodDto(saleListQuerySchema) {}
class CancelDto extends createZodDto(cancelSaleSchema) {}

@ApiTags('Vendas')
@ApiBearerAuth()
@Controller('sales')
export class SalesController {
  constructor(private readonly sales: SalesService) {}

  @RequirePermissions(PERMISSIONS.SALES_CREATE)
  @Get()
  list(@CurrentUser() user: AuthenticatedUser, @Query() q: SaleQueryDto) {
    return this.sales.list(user, q);
  }

  @RequirePermissions(PERMISSIONS.SALES_CREATE)
  @Get('options')
  options(@CurrentUser() user: AuthenticatedUser) {
    return this.sales.options(user);
  }

  @RequirePermissions(PERMISSIONS.SALES_CREATE)
  @Post()
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: SaleDto) {
    return this.sales.create(user, dto);
  }

  @RequirePermissions(PERMISSIONS.SALES_CREATE)
  @Get(':id')
  get(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.sales.get(user, id);
  }

  @RequirePermissions(PERMISSIONS.SALES_CREATE)
  @Put(':id')
  update(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: SaleDto) {
    return this.sales.update(user, id, dto);
  }

  @RequirePermissions(PERMISSIONS.SALES_COMPLETE)
  @Post(':id/complete')
  @HttpCode(200)
  complete(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.sales.complete(user, id);
  }

  @RequirePermissions(PERMISSIONS.SALES_CREATE)
  @Post(':id/cancel')
  @HttpCode(200)
  cancel(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: CancelDto) {
    return this.sales.cancel(user, id, dto.reason);
  }
}

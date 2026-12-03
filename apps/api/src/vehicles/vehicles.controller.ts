import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query, Res, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { PERMISSIONS } from '@lojist/shared';
import { CurrentUser, RequirePermissions } from '../common/decorators';
import { TransferVehicleDto, UpdateVehicleDto, VehicleDto, VehicleListQueryDto } from '../common/dto';
import { createZodDto } from 'nestjs-zod';
import { vehicleExpenseSchema } from '@lojist/shared';

class ExpenseDto extends createZodDto(vehicleExpenseSchema) {}
import { AuthenticatedUser } from '../common/request-context';
import { VehiclesService } from './vehicles.service';

@ApiTags('Estoque')
@ApiBearerAuth()
@Controller('vehicles')
export class VehiclesController {
  constructor(private readonly vehicles: VehiclesService) {}

  @RequirePermissions(PERMISSIONS.INVENTORY_VIEW)
  @Get()
  list(@CurrentUser() user: AuthenticatedUser, @Query() q: VehicleListQueryDto) {
    return this.vehicles.list(user, q);
  }

  @RequirePermissions(PERMISSIONS.INVENTORY_MANAGE)
  @Post()
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: VehicleDto) {
    return this.vehicles.create(user, dto);
  }

  @RequirePermissions(PERMISSIONS.INVENTORY_VIEW)
  @Get(':id')
  get(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.vehicles.get(user, id);
  }

  @RequirePermissions(PERMISSIONS.INVENTORY_MANAGE)
  @Patch(':id')
  update(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: UpdateVehicleDto) {
    return this.vehicles.update(user, id, dto);
  }

  @RequirePermissions(PERMISSIONS.INVENTORY_TRANSFER)
  @Post(':id/transfer')
  transfer(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: TransferVehicleDto) {
    return this.vehicles.transfer(user, id, dto);
  }

  @RequirePermissions(PERMISSIONS.INVENTORY_MANAGE)
  @Post(':id/photos')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024, files: 1 } }))
  addPhoto(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @UploadedFile() file: Express.Multer.File) {
    return this.vehicles.addPhoto(user, id, file);
  }

  @RequirePermissions(PERMISSIONS.INVENTORY_VIEW)
  @Get(':id/photos/:photoId')
  async photo(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Param('photoId') photoId: string, @Res() res: Response) {
    const { buffer, mimeType } = await this.vehicles.readPhoto(user, id, photoId);
    res.setHeader('Content-Type', mimeType);
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(buffer);
  }

  @RequirePermissions(PERMISSIONS.INVENTORY_MANAGE)
  @Delete(':id/photos/:photoId')
  @HttpCode(204)
  removePhoto(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Param('photoId') photoId: string) {
    return this.vehicles.removePhoto(user, id, photoId);
  }

  @RequirePermissions(PERMISSIONS.INVENTORY_MANAGE, PERMISSIONS.INVENTORY_VIEW_COSTS)
  @Post(':id/expenses')
  addExpense(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: ExpenseDto) {
    return this.vehicles.addExpense(user, id, dto);
  }
}

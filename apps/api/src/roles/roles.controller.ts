import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PERMISSIONS, PERMISSION_GROUPS } from '@lojist/shared';
import { CurrentUser, RequirePermissions } from '../common/decorators';
import { RoleDto } from '../common/dto';
import { AuthenticatedUser } from '../common/request-context';
import { RolesService } from './roles.service';

@ApiTags('Funções e permissões')
@ApiBearerAuth()
@Controller('roles')
export class RolesController {
  constructor(private readonly roles: RolesService) {}

  @RequirePermissions(PERMISSIONS.USERS_VIEW)
  @Get()
  list() {
    return this.roles.list();
  }

  @RequirePermissions(PERMISSIONS.ROLES_MANAGE)
  @Get('catalog')
  catalog() {
    return PERMISSION_GROUPS;
  }

  @RequirePermissions(PERMISSIONS.ROLES_MANAGE)
  @Post()
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: RoleDto) {
    return this.roles.create(user, dto);
  }

  @RequirePermissions(PERMISSIONS.ROLES_MANAGE)
  @Put(':id')
  update(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: RoleDto) {
    return this.roles.update(user, id, dto);
  }

  @RequirePermissions(PERMISSIONS.ROLES_MANAGE)
  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id') id: string) {
    return this.roles.remove(id);
  }
}

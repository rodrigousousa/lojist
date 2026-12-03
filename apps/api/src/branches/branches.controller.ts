import { Body, Controller, Get, Param, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '@lojist/shared';
import { CurrentUser, RequirePermissions } from '../common/decorators';
import { BranchDto } from '../common/dto';
import { AuthenticatedUser } from '../common/request-context';
import { BranchesService } from './branches.service';

@ApiTags('Filiais')
@ApiBearerAuth()
@Controller('branches')
export class BranchesController {
  constructor(private readonly branches: BranchesService) {}

  @RequirePermissions(PERMISSIONS.BRANCHES_MANAGE)
  @Get()
  list() {
    return this.branches.list();
  }

  @RequirePermissions(PERMISSIONS.BRANCHES_MANAGE)
  @Post()
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: BranchDto) {
    return this.branches.create(user, dto);
  }

  @RequirePermissions(PERMISSIONS.BRANCHES_MANAGE)
  @Put(':id')
  update(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: BranchDto) {
    return this.branches.update(user, id, dto);
  }
}

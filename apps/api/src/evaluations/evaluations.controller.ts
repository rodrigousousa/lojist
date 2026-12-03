import { Body, Controller, Get, Param, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '@lojist/shared';
import { CurrentUser, RequirePermissions } from '../common/decorators';
import { ConvertEvaluationDto, EvaluationDto, EvaluationListQueryDto } from '../common/dto';
import { AuthenticatedUser } from '../common/request-context';
import { EvaluationsService } from './evaluations.service';

@ApiTags('Avaliação de veículos')
@ApiBearerAuth()
@Controller('evaluations')
export class EvaluationsController {
  constructor(private readonly evaluations: EvaluationsService) {}

  @RequirePermissions(PERMISSIONS.EVALUATIONS_CREATE)
  @Get()
  list(@CurrentUser() user: AuthenticatedUser, @Query() q: EvaluationListQueryDto) {
    return this.evaluations.list(user, q);
  }

  @RequirePermissions(PERMISSIONS.EVALUATIONS_CREATE)
  @Post()
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: EvaluationDto) {
    return this.evaluations.create(user, dto);
  }

  @RequirePermissions(PERMISSIONS.EVALUATIONS_CREATE)
  @Get(':id')
  get(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.evaluations.get(user, id);
  }

  @RequirePermissions(PERMISSIONS.EVALUATIONS_CREATE)
  @Put(':id')
  update(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: EvaluationDto) {
    return this.evaluations.update(user, id, dto);
  }

  @RequirePermissions(PERMISSIONS.EVALUATIONS_CREATE, PERMISSIONS.INVENTORY_MANAGE)
  @Post(':id/convert')
  convert(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: ConvertEvaluationDto) {
    return this.evaluations.convert(user, id, dto);
  }
}

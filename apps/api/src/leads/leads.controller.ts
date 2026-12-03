import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { createZodDto } from 'nestjs-zod';
import { PERMISSIONS, agendaQuerySchema, interactionDoneSchema, leadInteractionSchema, leadListQuerySchema, leadSchema, moveLeadSchema, updateLeadSchema } from '@lojist/shared';
import { CurrentUser, RequirePermissions } from '../common/decorators';
import { AuthenticatedUser } from '../common/request-context';
import { LeadsService } from './leads.service';

class LeadDto extends createZodDto(leadSchema) {}
class UpdateLeadDto extends createZodDto(updateLeadSchema) {}
class MoveLeadDto extends createZodDto(moveLeadSchema) {}
class InteractionDto extends createZodDto(leadInteractionSchema) {}
class LeadQueryDto extends createZodDto(leadListQuerySchema) {}
class AgendaQueryDto extends createZodDto(agendaQuerySchema) {}
class DoneDto extends createZodDto(interactionDoneSchema) {}

@ApiTags('CRM')
@ApiBearerAuth()
@RequirePermissions(PERMISSIONS.CRM_ACCESS)
@Controller('leads')
export class LeadsController {
  constructor(private readonly leads: LeadsService) {}

  @Get()
  board(@CurrentUser() user: AuthenticatedUser, @Query() q: LeadQueryDto) {
    return this.leads.board(user, q);
  }

  @Get('agenda')
  agenda(@CurrentUser() user: AuthenticatedUser, @Query() q: AgendaQueryDto) {
    return this.leads.agenda(user, q);
  }

  @Get('metrics')
  metrics(@CurrentUser() user: AuthenticatedUser) {
    return this.leads.metrics(user);
  }

  @Post()
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: LeadDto) {
    return this.leads.create(user, dto);
  }

  @Get(':id')
  get(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.leads.get(user, id);
  }

  @Patch(':id')
  update(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: UpdateLeadDto) {
    return this.leads.update(user, id, dto);
  }

  @Post(':id/stage')
  move(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: MoveLeadDto) {
    return this.leads.move(user, id, dto);
  }

  @Post(':id/interactions')
  addInteraction(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: InteractionDto) {
    return this.leads.addInteraction(user, id, dto);
  }

  @Patch(':id/interactions/:interactionId')
  setDone(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Param('interactionId') interactionId: string, @Body() dto: DoneDto) {
    return this.leads.setInteractionDone(user, id, interactionId, dto.done);
  }
}

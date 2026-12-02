import { Body, Controller, Get, Param, Patch, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PlatformOnly } from '../common/decorators';
import { CreateCompanyDto, PlanDto, UpdateCompanyPlanDto, UpdateCompanyStatusDto } from '../common/dto';
import { PlatformService } from './platform.service';
import { ProvisioningService } from './provisioning.service';

@ApiTags('Plataforma (Super Admin)')
@ApiBearerAuth()
@PlatformOnly()
@Controller('platform')
export class PlatformController {
  constructor(
    private readonly platform: PlatformService,
    private readonly provisioning: ProvisioningService,
  ) {}

  @Get('stats')
  stats() {
    return this.platform.stats();
  }

  @Get('plans')
  listPlans() {
    return this.platform.listPlans();
  }

  @Post('plans')
  createPlan(@Body() dto: PlanDto) {
    return this.platform.createPlan(dto);
  }

  @Put('plans/:id')
  updatePlan(@Param('id') id: string, @Body() dto: PlanDto) {
    return this.platform.updatePlan(id, dto);
  }

  @Get('companies')
  listCompanies() {
    return this.platform.listCompanies();
  }

  @Post('companies')
  createCompany(@Body() dto: CreateCompanyDto) {
    return this.provisioning.createCompany(dto);
  }

  @Get('companies/:id')
  getCompany(@Param('id') id: string) {
    return this.platform.getCompany(id);
  }

  @Patch('companies/:id/status')
  updateStatus(@Param('id') id: string, @Body() dto: UpdateCompanyStatusDto) {
    return this.platform.updateStatus(id, dto.status, dto.reason);
  }

  @Patch('companies/:id/plan')
  changeCompanyPlan(@Param('id') id: string, @Body() dto: UpdateCompanyPlanDto) {
    return this.platform.changeCompanyPlan(id, dto.planId);
  }
}

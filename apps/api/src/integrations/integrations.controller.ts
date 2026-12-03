import { Body, Controller, Get, HttpException, Inject, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { createZodDto } from 'nestjs-zod';
import { PERMISSIONS, VehicleType, fipeTypeQuerySchema, plateLookupSchema } from '@lojist/shared';
import { CurrentUser, RequirePermissions } from '../common/decorators';
import { AuthenticatedUser } from '../common/request-context';
import { TenantPrisma } from '../prisma/tenant-prisma.service';
import { FIPE_PROVIDER, FipeProvider } from './fipe/fipe.provider';
import { PLATE_PROVIDER, PlateProvider } from './plate/plate.provider';

class PlateLookupDto extends createZodDto(plateLookupSchema) {}
class FipeTypeQuery extends createZodDto(fipeTypeQuerySchema) {}

const segment = /^[\w.-]{1,30}$/;
function seg(v: string) {
  if (!segment.test(v)) throw new HttpException({ statusCode: 400, message: 'Parâmetro inválido.' }, 400);
  return v;
}

@ApiTags('Integrações')
@ApiBearerAuth()
@Controller('integrations')
export class IntegrationsController {
  constructor(
    @Inject(FIPE_PROVIDER) private readonly fipe: FipeProvider,
    @Inject(PLATE_PROVIDER) private readonly plate: PlateProvider,
    private readonly tenant: TenantPrisma,
  ) {}

  /** Situação das integrações, para a interface orientar o usuário. */
  @RequirePermissions(PERMISSIONS.EVALUATIONS_CREATE)
  @Get('status')
  status() {
    return {
      fipe: { provider: this.fipe.name, configured: this.fipe.configured },
      plate: { provider: this.plate.name, configured: this.plate.configured },
      ocr: { provider: 'none', configured: false },
    };
  }

  /** Consulta veicular por placa. Toda tentativa é registrada (rastreabilidade e custo). */
  @RequirePermissions(PERMISSIONS.EVALUATIONS_CREATE)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Post('plate/lookup')
  async lookupPlate(@CurrentUser() user: AuthenticatedUser, @Body() dto: PlateLookupDto) {
    try {
      const data = await this.plate.lookup(dto.plate);
      const record = await this.tenant.client.plateLookup.create({
        data: { companyId: user.companyId!, userId: user.id, plate: dto.plate, provider: this.plate.name, success: !!data, response: (data ?? undefined) as any },
      });
      return { lookupId: record.id, provider: this.plate.name, found: !!data, data };
    } catch (err) {
      const code = err instanceof HttpException ? ((err.getResponse() as any)?.reason ?? 'ERROR') : 'ERROR';
      await this.tenant.client.plateLookup.create({
        data: { companyId: user.companyId!, userId: user.id, plate: dto.plate, provider: this.plate.name, success: false, errorCode: String(code) },
      });
      throw err;
    }
  }

  @RequirePermissions(PERMISSIONS.EVALUATIONS_CREATE)
  @Get('fipe/brands')
  brands(@Query() q: FipeTypeQuery) {
    return this.fipe.brands(q.type as VehicleType);
  }

  @RequirePermissions(PERMISSIONS.EVALUATIONS_CREATE)
  @Get('fipe/brands/:brand/models')
  models(@Query() q: FipeTypeQuery, @Param('brand') brand: string) {
    return this.fipe.models(q.type as VehicleType, seg(brand));
  }

  @RequirePermissions(PERMISSIONS.EVALUATIONS_CREATE)
  @Get('fipe/brands/:brand/models/:model/years')
  years(@Query() q: FipeTypeQuery, @Param('brand') brand: string, @Param('model') model: string) {
    return this.fipe.years(q.type as VehicleType, seg(brand), seg(model));
  }

  @RequirePermissions(PERMISSIONS.EVALUATIONS_CREATE)
  @Get('fipe/brands/:brand/models/:model/years/:year')
  price(@Query() q: FipeTypeQuery, @Param('brand') brand: string, @Param('model') model: string, @Param('year') year: string) {
    return this.fipe.price(q.type as VehicleType, seg(brand), seg(model), seg(year));
  }

  @RequirePermissions(PERMISSIONS.EVALUATIONS_CREATE)
  @Get('fipe/codes/:code/years')
  yearsByCode(@Query() q: FipeTypeQuery, @Param('code') code: string) {
    return this.fipe.yearsByFipeCode(q.type as VehicleType, seg(code));
  }

  @RequirePermissions(PERMISSIONS.EVALUATIONS_CREATE)
  @Get('fipe/codes/:code/years/:year')
  priceByCode(@Query() q: FipeTypeQuery, @Param('code') code: string, @Param('year') year: string) {
    return this.fipe.priceByFipeCode(q.type as VehicleType, seg(code), seg(year));
  }
}

import { Global, Module } from '@nestjs/common';
import { CommissionsController } from './commissions.controller';
import { CommissionsService } from './commissions.service';

@Global()
@Module({ controllers: [CommissionsController], providers: [CommissionsService], exports: [CommissionsService] })
export class CommissionsModule {}

import { Module } from '@nestjs/common';
import { PlatformController } from './platform.controller';
import { PlatformService } from './platform.service';
import { ProvisioningService } from './provisioning.service';

@Module({ controllers: [PlatformController], providers: [PlatformService, ProvisioningService], exports: [ProvisioningService] })
export class PlatformModule {}

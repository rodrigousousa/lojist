import { Module } from '@nestjs/common';
import { EvaluationsModule } from '../evaluations/evaluations.module';
import { SalesController } from './sales.controller';
import { SalesService } from './sales.service';

@Module({ imports: [EvaluationsModule], controllers: [SalesController], providers: [SalesService] })
export class SalesModule {}

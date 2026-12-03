import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_PIPE } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { ZodValidationPipe } from 'nestjs-zod';
import { APP_CONFIG, AppConfig, loadConfig } from './config';
import { PrismaModule } from './prisma/prisma.module';
import { CommonModule } from './common/common.module';
import { StorageModule } from './storage/storage.module';
import { AuthGuard } from './common/auth.guard';
import { AllExceptionsFilter } from './common/http-exception.filter';
import { ContextMiddleware } from './common/context.middleware';
import { AuthModule } from './auth/auth.module';
import { PlatformModule } from './platform/platform.module';
import { CompanyModule } from './company/company.module';
import { UsersModule } from './users/users.module';
import { RolesModule } from './roles/roles.module';
import { BranchesModule } from './branches/branches.module';
import { AuditModule } from './audit/audit.module';
import { PolicyModule } from './policy/policy.module';
import { IntegrationsModule } from './integrations/integrations.module';
import { EvaluationsModule } from './evaluations/evaluations.module';
import { VehiclesModule } from './vehicles/vehicles.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { HealthController } from './health.controller';
import { FinanceModule } from './finance/finance.module';
import { CommissionsModule } from './commissions/commissions.module';
import { CustomersModule } from './customers/customers.module';
import { SalesModule } from './sales/sales.module';
import { LeadsModule } from './leads/leads.module';
import { Global } from '@nestjs/common';

@Global()
@Module({
  providers: [{ provide: APP_CONFIG, useFactory: loadConfig }],
  exports: [APP_CONFIG],
})
class ConfigModule {}

@Module({
  imports: [
    ConfigModule,
    JwtModule.registerAsync({
      global: true,
      inject: [APP_CONFIG],
      useFactory: (c: AppConfig) => ({
        secret: c.jwtAccessSecret,
        signOptions: { expiresIn: c.jwtAccessTtl as any, issuer: 'lojist', audience: 'lojist-api' },
        verifyOptions: { issuer: 'lojist', audience: 'lojist-api' },
      }),
    }),
    ThrottlerModule.forRoot({
      throttlers: [{ ttl: 60_000, limit: 300 }],
      // Desligável apenas fora de produção (usado na suíte de testes).
      skipIf: () => process.env.DISABLE_RATE_LIMIT === 'true' && process.env.NODE_ENV !== 'production',
    }),
    PrismaModule,
    CommonModule,
    StorageModule,
    AuthModule,
    PlatformModule,
    CompanyModule,
    UsersModule,
    RolesModule,
    BranchesModule,
    AuditModule,
    PolicyModule,
    IntegrationsModule,
    EvaluationsModule,
    VehiclesModule,
    DashboardModule,
    FinanceModule,
    CommissionsModule,
    CustomersModule,
    SalesModule,
    LeadsModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_PIPE, useClass: ZodValidationPipe },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(ContextMiddleware).forRoutes('*');
  }
}

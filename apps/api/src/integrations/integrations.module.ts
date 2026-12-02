import { Module } from '@nestjs/common';
import { APP_CONFIG, AppConfig } from '../config';
import { IntegrationsController } from './integrations.controller';
import { FIPE_PROVIDER } from './fipe/fipe.provider';
import { NoneFipeProvider } from './fipe/none.fipe-provider';
import { ParallelumFipeProvider } from './fipe/parallelum.fipe-provider';
import { PLATE_PROVIDER } from './plate/plate.provider';
import { NonePlateProvider } from './plate/none.plate-provider';

/**
 * Integrações são escolhidas por configuração e podem ser trocadas sem
 * alterar os módulos de negócio. Para adicionar um fornecedor, implemente
 * a interface correspondente e registre-o aqui.
 */
@Module({
  controllers: [IntegrationsController],
  providers: [
    {
      provide: FIPE_PROVIDER,
      inject: [APP_CONFIG],
      useFactory: (c: AppConfig) =>
        c.fipeProvider === 'parallelum' ? new ParallelumFipeProvider(c.fipeApiBaseUrl, c.fipeApiToken) : new NoneFipeProvider(),
    },
    {
      provide: PLATE_PROVIDER,
      inject: [APP_CONFIG],
      useFactory: (c: AppConfig) => {
        switch (c.plateProvider) {
          // Fornecedores homologados serão adicionados aqui.
          default:
            return new NonePlateProvider();
        }
      },
    },
  ],
  exports: [FIPE_PROVIDER, PLATE_PROVIDER],
})
export class IntegrationsModule {}

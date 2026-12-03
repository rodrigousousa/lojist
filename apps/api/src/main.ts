import 'reflect-metadata';
import { loadLocalEnv } from './env';
loadLocalEnv();
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { cleanupOpenApiDoc } from 'nestjs-zod';
import { AppModule } from './app.module';
import { APP_CONFIG, AppConfig } from './config';
import { configureApp } from './bootstrap';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get<AppConfig>(APP_CONFIG);
  configureApp(app, config);

  if (process.env.NODE_ENV !== 'production' || process.env.ENABLE_API_DOCS === 'true') {
    const doc = SwaggerModule.createDocument(
      app,
      new DocumentBuilder()
        .setTitle('Lojist API')
        .setDescription('API da plataforma Lojist — gestão para lojas e concessionárias de veículos.')
        .setVersion('0.1.0')
        .addBearerAuth()
        .build(),
    );
    SwaggerModule.setup('api/docs', app, cleanupOpenApiDoc(doc));
  }

  await app.listen(config.port);
  console.log(`Lojist API ouvindo em http://localhost:${config.port}/api (docs em /api/docs)`);
}
bootstrap();

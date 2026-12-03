import { INestApplication } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppConfig } from './config';

/** Configuração HTTP compartilhada entre o servidor e os testes e2e. */
export function configureApp(app: INestApplication, config: AppConfig) {
  const express = app as NestExpressApplication;
  // Quantos proxies existem entre o visitante e a API (Vercel + Render = 2).
  // Necessário para o IP real nos limites de tentativas e na auditoria.
  express.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS ?? 1));
  express.disable('x-powered-by');
  app.setGlobalPrefix('api');
  app.use(helmet());
  app.use(cookieParser());
  app.enableCors({ origin: config.webOrigin, credentials: true });
  app.enableShutdownHooks();
}

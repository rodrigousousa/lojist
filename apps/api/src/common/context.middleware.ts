import { Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { RequestContext } from './request-context';

/** Abre o contexto assíncrono da requisição; o AuthGuard preenche o usuário. */
@Injectable()
export class ContextMiddleware implements NestMiddleware {
  use(req: Request, _res: Response, next: NextFunction) {
    RequestContext.run({ ip: req.ip, userAgent: req.headers['user-agent'] }, () => next());
  }
}

import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ZodValidationException } from 'nestjs-zod';
import type { Response } from 'express';
import { TenantIsolationError } from '../prisma/tenant-prisma.service';

/**
 * Padroniza as respostas de erro: { statusCode, message, code?, errors? }.
 * Nunca expõe detalhes internos (stack, SQL) ao cliente.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('HTTP');

  catch(exception: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();

    if (exception instanceof ZodValidationException) {
      const zodError = exception.getZodError() as { issues: { path: (string | number)[]; message: string }[] };
      const errors = zodError.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
      return res.status(400).json({ statusCode: 400, code: 'VALIDATION_ERROR', message: errors[0]?.message ?? 'Dados inválidos.', errors });
    }
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      const payload = typeof body === 'string' ? { statusCode: status, message: body } : { statusCode: status, ...(body as object) };
      return res.status(status).json(payload);
    }
    if (exception instanceof TenantIsolationError) {
      this.logger.error(`Violação de isolamento de tenant: ${exception.message}`);
      return res.status(403).json({ statusCode: 403, message: 'Operação não permitida.' });
    }
    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2025') return res.status(404).json({ statusCode: 404, message: 'Registro não encontrado.' });
      if (exception.code === 'P2002') return res.status(409).json({ statusCode: 409, message: 'Já existe um registro com estes dados.' });
    }
    this.logger.error(exception instanceof Error ? exception.stack : String(exception));
    return res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ statusCode: 500, message: 'Erro interno. Tente novamente.' });
  }
}

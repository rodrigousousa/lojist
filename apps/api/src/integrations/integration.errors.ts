import { HttpException, HttpStatus } from '@nestjs/common';

/**
 * Integração externa indisponível ou não configurada. A interface deve
 * informar claramente o usuário e permitir que ele continue manualmente.
 */
export class IntegrationUnavailableException extends HttpException {
  constructor(integration: string, message: string, reason: 'NOT_CONFIGURED' | 'UNAVAILABLE' | 'NOT_FOUND' = 'UNAVAILABLE') {
    super(
      {
        statusCode: reason === 'NOT_FOUND' ? HttpStatus.NOT_FOUND : HttpStatus.SERVICE_UNAVAILABLE,
        code: reason === 'NOT_FOUND' ? 'INTEGRATION_NOT_FOUND' : 'INTEGRATION_UNAVAILABLE',
        integration,
        reason,
        message,
        manualFallback: true,
      },
      reason === 'NOT_FOUND' ? HttpStatus.NOT_FOUND : HttpStatus.SERVICE_UNAVAILABLE,
    );
  }
}

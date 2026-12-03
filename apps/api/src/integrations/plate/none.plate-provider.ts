import { IntegrationUnavailableException } from '../integration.errors';
import { PlateProvider } from './plate.provider';

/** Usado enquanto nenhum fornecedor autorizado de dados veiculares foi contratado. */
export class NonePlateProvider implements PlateProvider {
  readonly name = 'none';
  readonly configured = false;
  async lookup(): Promise<never> {
    throw new IntegrationUnavailableException(
      'plate',
      'A consulta veicular por placa ainda não está habilitada para sua empresa. Preencha os dados do veículo manualmente.',
      'NOT_CONFIGURED',
    );
  }
}

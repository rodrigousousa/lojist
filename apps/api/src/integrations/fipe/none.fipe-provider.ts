import { IntegrationUnavailableException } from '../integration.errors';
import { FipeProvider } from './fipe.provider';

const fail = (): never => {
  throw new IntegrationUnavailableException(
    'fipe',
    'A consulta à tabela FIPE não está configurada. Informe o valor FIPE manualmente.',
    'NOT_CONFIGURED',
  );
};

export class NoneFipeProvider implements FipeProvider {
  readonly name = 'none';
  readonly configured = false;
  brands = fail;
  models = fail;
  years = fail;
  price = fail;
  yearsByFipeCode = fail;
  priceByFipeCode = fail;
}

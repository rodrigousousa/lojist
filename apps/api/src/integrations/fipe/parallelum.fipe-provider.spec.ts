import { ParallelumFipeProvider } from './parallelum.fipe-provider';
import { IntegrationUnavailableException } from '../integration.errors';

function mockFetch(status: number, body: unknown) {
  return jest.fn().mockResolvedValue({ status, ok: status >= 200 && status < 300, json: async () => body });
}

describe('ParallelumFipeProvider', () => {
  const base = 'https://fipe.example/api/v2';

  it('converte o preço da FIPE para centavos e usa o token', async () => {
    const fetchImpl = mockFetch(200, {
      brand: 'VW - VolksWagen', codeFipe: '005340-6', fuel: 'Gasolina', model: 'Gol 1.0',
      modelYear: 2014, price: 'R$ 30.123,45', referenceMonth: 'novembro de 2026',
    });
    const p = new ParallelumFipeProvider(base, 'tok', fetchImpl as any);
    const price = await p.price('cars', '59', '5940', '2014-1');
    expect(price).toEqual({
      fipeCode: '005340-6', brand: 'VW - VolksWagen', model: 'Gol 1.0', yearModel: '2014',
      fuel: 'Gasolina', valueCents: 3_012_345, referenceMonth: 'novembro de 2026',
    });
    expect(fetchImpl).toHaveBeenCalledWith(`${base}/cars/brands/59/models/5940/years/2014-1`, expect.objectContaining({
      headers: expect.objectContaining({ 'X-Subscription-Token': 'tok' }),
    }));
  });

  it('usa cache para consultas repetidas', async () => {
    const fetchImpl = mockFetch(200, [{ code: '1', name: 'Acura' }]);
    const p = new ParallelumFipeProvider(base, undefined, fetchImpl as any);
    await p.brands('cars');
    await p.brands('cars');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('erros do fornecedor viram indisponibilidade com fallback manual', async () => {
    const p = new ParallelumFipeProvider(base, undefined, mockFetch(500, {}) as any);
    await expect(p.brands('cars')).rejects.toBeInstanceOf(IntegrationUnavailableException);
  });

  it('falha de rede vira indisponibilidade', async () => {
    const p = new ParallelumFipeProvider(base, undefined, jest.fn().mockRejectedValue(new Error('ECONNRESET')) as any);
    await expect(p.brands('cars')).rejects.toMatchObject({ response: expect.objectContaining({ manualFallback: true }) });
  });
});

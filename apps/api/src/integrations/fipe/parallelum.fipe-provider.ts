import { Logger } from '@nestjs/common';
import { parseMoneyToCents, VehicleType } from '@lojist/shared';
import { IntegrationUnavailableException } from '../integration.errors';
import { TtlCache } from '../ttl-cache';
import { FipeOption, FipePrice, FipeProvider } from './fipe.provider';

const HOUR = 3_600_000;

interface RawPrice {
  brand: string;
  codeFipe: string;
  fuel: string;
  model: string;
  modelYear: number;
  price: string;
  referenceMonth: string;
}

/**
 * Adaptador para a "FIPE API" v2 (https://deividfortuna.github.io/fipe/v2/),
 * que espelha os dados publicados pela Fundação Instituto de Pesquisas
 * Econômicas. Sem token o fornecedor aplica limite diário de requisições;
 * com token (header X-Subscription-Token) o limite é ampliado.
 *
 * IMPORTANTE: antes de uso comercial, validar termos de uso, SLA e custos
 * com o fornecedor — ver docs/INTEGRACOES.md.
 */
export class ParallelumFipeProvider implements FipeProvider {
  readonly name = 'parallelum';
  readonly configured = true;
  private readonly logger = new Logger('FipeParallelum');
  private readonly cache = new TtlCache<unknown>();

  constructor(
    private readonly baseUrl: string,
    private readonly token?: string,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  private async get<T>(path: string, ttlMs: number): Promise<T> {
    const cached = this.cache.get(path);
    if (cached !== undefined) return cached as T;

    let res: Response;
    try {
      res = await this.fetchImpl(`${this.baseUrl}${path}`, {
        headers: { accept: 'application/json', ...(this.token ? { 'X-Subscription-Token': this.token } : {}) },
        signal: AbortSignal.timeout(10_000),
      });
    } catch (err) {
      this.logger.warn(`Falha de rede na consulta FIPE ${path}: ${(err as Error).message}`);
      throw new IntegrationUnavailableException('fipe', 'Não foi possível consultar a tabela FIPE agora. Tente novamente ou informe o valor manualmente.');
    }
    if (res.status === 404) {
      throw new IntegrationUnavailableException('fipe', 'Veículo não encontrado na tabela FIPE.', 'NOT_FOUND');
    }
    if (res.status === 429) {
      throw new IntegrationUnavailableException('fipe', 'Limite de consultas à FIPE atingido. Tente mais tarde ou informe o valor manualmente.');
    }
    if (!res.ok) {
      this.logger.warn(`Consulta FIPE ${path} retornou HTTP ${res.status}`);
      throw new IntegrationUnavailableException('fipe', 'A consulta FIPE está indisponível no momento. Informe o valor manualmente.');
    }
    const data = (await res.json()) as T;
    this.cache.set(path, data, ttlMs);
    return data;
  }

  private mapPrice(raw: RawPrice): FipePrice {
    const valueCents = parseMoneyToCents(raw.price);
    if (!valueCents) {
      throw new IntegrationUnavailableException('fipe', 'O fornecedor FIPE retornou um valor inválido. Informe o valor manualmente.');
    }
    return {
      fipeCode: raw.codeFipe,
      brand: raw.brand,
      model: raw.model,
      yearModel: raw.modelYear === 32000 ? 'Zero km' : String(raw.modelYear),
      fuel: raw.fuel,
      valueCents,
      referenceMonth: raw.referenceMonth,
    };
  }

  brands(type: VehicleType) {
    return this.get<FipeOption[]>(`/${type}/brands`, 24 * HOUR);
  }
  models(type: VehicleType, brand: string) {
    return this.get<FipeOption[]>(`/${type}/brands/${encodeURIComponent(brand)}/models`, 24 * HOUR);
  }
  years(type: VehicleType, brand: string, model: string) {
    return this.get<FipeOption[]>(`/${type}/brands/${encodeURIComponent(brand)}/models/${encodeURIComponent(model)}/years`, 24 * HOUR);
  }
  async price(type: VehicleType, brand: string, model: string, year: string) {
    const raw = await this.get<RawPrice>(
      `/${type}/brands/${encodeURIComponent(brand)}/models/${encodeURIComponent(model)}/years/${encodeURIComponent(year)}`,
      6 * HOUR,
    );
    return this.mapPrice(raw);
  }
  yearsByFipeCode(type: VehicleType, fipeCode: string) {
    return this.get<FipeOption[]>(`/${type}/${encodeURIComponent(fipeCode)}/years`, 24 * HOUR);
  }
  async priceByFipeCode(type: VehicleType, fipeCode: string, year: string) {
    const raw = await this.get<RawPrice>(`/${type}/${encodeURIComponent(fipeCode)}/years/${encodeURIComponent(year)}`, 6 * HOUR);
    return this.mapPrice(raw);
  }
}

import type { VehicleType } from '@lojist/shared';

export interface FipeOption {
  code: string;
  name: string;
}

export interface FipePrice {
  fipeCode: string;
  brand: string;
  model: string;
  yearModel: string;
  fuel: string;
  valueCents: number;
  referenceMonth: string;
}

/** Contrato de qualquer fornecedor da tabela FIPE. */
export interface FipeProvider {
  readonly name: string;
  readonly configured: boolean;
  brands(type: VehicleType): Promise<FipeOption[]>;
  models(type: VehicleType, brandCode: string): Promise<FipeOption[]>;
  years(type: VehicleType, brandCode: string, modelCode: string): Promise<FipeOption[]>;
  price(type: VehicleType, brandCode: string, modelCode: string, yearCode: string): Promise<FipePrice>;
  yearsByFipeCode(type: VehicleType, fipeCode: string): Promise<FipeOption[]>;
  priceByFipeCode(type: VehicleType, fipeCode: string, yearCode: string): Promise<FipePrice>;
}

export const FIPE_PROVIDER = Symbol('FIPE_PROVIDER');

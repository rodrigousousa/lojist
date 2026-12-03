export interface PlateVehicleData {
  brand?: string | null;
  model?: string | null;
  version?: string | null;
  yearManufacture?: number | null;
  yearModel?: number | null;
  engine?: string | null;
  fuel?: string | null;
  transmission?: string | null;
  color?: string | null;
  /** Campos adicionais retornados pelo fornecedor, exibidos como "outras informações". */
  extra?: Record<string, string>;
}

/**
 * Contrato do fornecedor de consulta veicular por placa. Fornecedores reais
 * devem ser contratados e homologados (ver docs/INTEGRACOES.md). A placa,
 * isoladamente, nem sempre retorna todos os dados: campos ausentes devem
 * vir nulos para preenchimento manual.
 */
export interface PlateProvider {
  readonly name: string;
  readonly configured: boolean;
  lookup(plate: string): Promise<PlateVehicleData | null>;
}

export const PLATE_PROVIDER = Symbol('PLATE_PROVIDER');

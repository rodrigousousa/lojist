/** Enums de domínio compartilhados entre API, web e mobile. */

export const VEHICLE_STATUSES = [
  'NEGOTIATING',
  'AWAITING_DOCUMENTS',
  'PREPARING',
  'AVAILABLE',
  'RESERVED',
  'SOLD',
  'WRITTEN_OFF',
] as const;
export type VehicleStatus = (typeof VEHICLE_STATUSES)[number];

export const VEHICLE_STATUS_LABELS: Record<VehicleStatus, string> = {
  NEGOTIATING: 'Em negociação',
  AWAITING_DOCUMENTS: 'Aguardando documentação',
  PREPARING: 'Em preparação',
  AVAILABLE: 'Disponível',
  RESERVED: 'Reservado',
  SOLD: 'Vendido',
  WRITTEN_OFF: 'Baixado',
};

export const FUEL_TYPES = ['GASOLINE', 'ETHANOL', 'FLEX', 'DIESEL', 'HYBRID', 'ELECTRIC', 'CNG', 'OTHER'] as const;
export type FuelType = (typeof FUEL_TYPES)[number];
export const FUEL_LABELS: Record<FuelType, string> = {
  GASOLINE: 'Gasolina',
  ETHANOL: 'Etanol',
  FLEX: 'Flex',
  DIESEL: 'Diesel',
  HYBRID: 'Híbrido',
  ELECTRIC: 'Elétrico',
  CNG: 'GNV',
  OTHER: 'Outro',
};

export const TRANSMISSIONS = ['MANUAL', 'AUTOMATIC', 'CVT', 'AUTOMATED', 'OTHER'] as const;
export type Transmission = (typeof TRANSMISSIONS)[number];
export const TRANSMISSION_LABELS: Record<Transmission, string> = {
  MANUAL: 'Manual',
  AUTOMATIC: 'Automático',
  CVT: 'CVT',
  AUTOMATED: 'Automatizado',
  OTHER: 'Outro',
};

export const VEHICLE_TYPES = ['cars', 'motorcycles', 'trucks'] as const;
export type VehicleType = (typeof VEHICLE_TYPES)[number];
export const VEHICLE_TYPE_LABELS: Record<VehicleType, string> = {
  cars: 'Carros e utilitários',
  motorcycles: 'Motos',
  trucks: 'Caminhões',
};

export const EVALUATION_RESULT_LABELS = {
  WITHIN_POLICY: 'Dentro da política',
  OUTSIDE_POLICY: 'Fora da política',
  PENDING: 'Aguardando avaliação',
} as const;

export const COMPANY_STATUSES = ['TRIAL', 'ACTIVE', 'PAST_DUE', 'SUSPENDED', 'CANCELED'] as const;
export type CompanyStatus = (typeof COMPANY_STATUSES)[number];
export const COMPANY_STATUS_LABELS: Record<CompanyStatus, string> = {
  TRIAL: 'Período de teste',
  ACTIVE: 'Ativa',
  PAST_DUE: 'Pagamento pendente',
  SUSPENDED: 'Suspensa',
  CANCELED: 'Cancelada',
};

/** Origem dos dados: deixa explícito ao usuário quando algo foi digitado manualmente. */
export const DATA_SOURCES = ['PROVIDER', 'MANUAL'] as const;
export type DataSource = (typeof DATA_SOURCES)[number];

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

export const PAYMENT_METHODS = ['CASH', 'PIX', 'TRANSFER', 'DEBIT_CARD', 'CREDIT_CARD', 'BANK_SLIP', 'FINANCING', 'TRADE_IN', 'OTHER'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  CASH: 'Dinheiro',
  PIX: 'PIX',
  TRANSFER: 'Transferência',
  DEBIT_CARD: 'Cartão de débito',
  CREDIT_CARD: 'Cartão de crédito',
  BANK_SLIP: 'Boleto',
  FINANCING: 'Financiamento',
  TRADE_IN: 'Veículo na troca',
  OTHER: 'Outro',
};

export const SALE_STATUS_LABELS = {
  PROPOSAL: 'Proposta',
  COMPLETED: 'Concluída',
  CANCELED: 'Cancelada',
} as const;
export type SaleStatus = keyof typeof SALE_STATUS_LABELS;

export const ENTRY_TYPE_LABELS = { RECEIVABLE: 'A receber', PAYABLE: 'A pagar' } as const;
export type EntryType = keyof typeof ENTRY_TYPE_LABELS;
export const ENTRY_STATUS_LABELS = { OPEN: 'Em aberto', PAID: 'Pago', CANCELED: 'Cancelado' } as const;
export type EntryStatus = keyof typeof ENTRY_STATUS_LABELS;

export const COMMISSION_TYPE_LABELS = {
  PERCENT_PRICE: '% sobre o preço de venda',
  PERCENT_PROFIT: '% sobre o lucro bruto',
  FIXED: 'Valor fixo por veículo',
} as const;
export const COMMISSION_STATUS_LABELS = { PENDING: 'A pagar', PAID: 'Paga', CANCELED: 'Cancelada' } as const;

/** Categorias financeiras criadas automaticamente para cada empresa. */
export const SYSTEM_FINANCIAL_CATEGORIES = [
  { key: 'vehicle_sale', name: 'Venda de veículos', type: 'RECEIVABLE' },
  { key: 'vehicle_purchase', name: 'Compra de veículos', type: 'PAYABLE' },
  { key: 'commission', name: 'Comissões', type: 'PAYABLE' },
  { key: 'vehicle_expense', name: 'Preparação e despesas de veículos', type: 'PAYABLE' },
  { key: 'other_income', name: 'Outras receitas', type: 'RECEIVABLE' },
  { key: 'admin_expense', name: 'Despesas administrativas', type: 'PAYABLE' },
  { key: 'payroll', name: 'Salários e encargos', type: 'PAYABLE' },
  { key: 'rent', name: 'Aluguel e ocupação', type: 'PAYABLE' },
  { key: 'marketing', name: 'Marketing e anúncios', type: 'PAYABLE' },
  { key: 'taxes', name: 'Impostos e taxas', type: 'PAYABLE' },
] as const;

// ---------- CRM ----------
export const LEAD_STAGES = ['NEW', 'IN_SERVICE', 'VISIT_SCHEDULED', 'PROPOSAL', 'NEGOTIATION', 'WON', 'LOST'] as const;
export type LeadStage = (typeof LEAD_STAGES)[number];
export const LEAD_STAGE_LABELS: Record<LeadStage, string> = {
  NEW: 'Novo lead',
  IN_SERVICE: 'Em atendimento',
  VISIT_SCHEDULED: 'Visita agendada',
  PROPOSAL: 'Proposta',
  NEGOTIATION: 'Negociação',
  WON: 'Venda concluída',
  LOST: 'Perdida',
};
/** Etapas abertas do funil, na ordem do quadro. */
export const OPEN_LEAD_STAGES: LeadStage[] = ['NEW', 'IN_SERVICE', 'VISIT_SCHEDULED', 'PROPOSAL', 'NEGOTIATION'];

export const LEAD_SOURCES = ['WALK_IN', 'PHONE', 'WHATSAPP', 'INSTAGRAM', 'FACEBOOK', 'WEBSITE', 'MARKETPLACE', 'REFERRAL', 'RETURNING', 'OTHER'] as const;
export type LeadSource = (typeof LEAD_SOURCES)[number];
export const LEAD_SOURCE_LABELS: Record<LeadSource, string> = {
  WALK_IN: 'Visita à loja',
  PHONE: 'Telefone',
  WHATSAPP: 'WhatsApp',
  INSTAGRAM: 'Instagram',
  FACEBOOK: 'Facebook',
  WEBSITE: 'Site',
  MARKETPLACE: 'Portal de anúncios',
  REFERRAL: 'Indicação',
  RETURNING: 'Cliente da loja',
  OTHER: 'Outro',
};

export const INTERACTION_TYPES = ['NOTE', 'CALL', 'WHATSAPP', 'EMAIL', 'VISIT', 'TASK', 'STAGE_CHANGE', 'SYSTEM'] as const;
export type InteractionType = (typeof INTERACTION_TYPES)[number];
export const INTERACTION_TYPE_LABELS: Record<InteractionType, string> = {
  NOTE: 'Anotação',
  CALL: 'Ligação',
  WHATSAPP: 'WhatsApp',
  EMAIL: 'E-mail',
  VISIT: 'Visita',
  TASK: 'Retorno agendado',
  STAGE_CHANGE: 'Mudança de etapa',
  SYSTEM: 'Sistema',
};

export const LOST_REASONS = [
  'Comprou em outra loja',
  'Preço acima do esperado',
  'Financiamento não aprovado',
  'Desistiu da compra',
  'Veículo já vendido',
  'Sem retorno do cliente',
  'Avaliação da troca abaixo do esperado',
] as const;

import type { EvaluationOutcome, MarginType, VehicleStatus } from '@lojist/shared';

export interface Session {
  user: {
    id: string;
    name: string;
    email: string;
    platformRole: 'NONE' | 'SUPER_ADMIN';
    role: { id: string; key: string | null; name: string } | null;
    permissions: string[];
    allBranches: boolean;
  };
  company: null | {
    id: string;
    name: string;
    status: string;
    trialEndsAt: string | null;
    plan: { code: string; name: string };
    subscription: { canOperate: boolean; message: string | null; status: string; trialExpired: boolean };
  };
  branches: { id: string; name: string; isMain: boolean }[];
}

export interface Policy {
  id: string;
  version: number;
  marginType: MarginType;
  minDiscountCents: number | null;
  minDiscountBps: number | null;
  notes: string | null;
  isCurrent: boolean;
  createdByName: string;
  createdAt: string;
  supersededAt: string | null;
  _count?: { evaluations: number };
}

export interface Evaluation {
  id: string;
  plate: string | null;
  branchId: string | null;
  branch?: { id: string; name: string } | null;
  userId: string;
  userName: string;
  vehicleDataSource: 'PROVIDER' | 'MANUAL';
  brand: string | null;
  model: string | null;
  version: string | null;
  yearManufacture: number | null;
  yearModel: number | null;
  engine: string | null;
  fuel: string | null;
  transmission: string | null;
  color: string | null;
  mileage: number | null;
  vehicleType: string;
  fipeCode: string | null;
  fipeBrand: string | null;
  fipeModel: string | null;
  fipeYearModel: string | null;
  fipeFuel: string | null;
  fipeValueCents: number | null;
  fipeReferenceMonth: string | null;
  fipeSource: 'PROVIDER' | 'MANUAL' | null;
  policyVersion: number | null;
  policyMarginType: MarginType | null;
  policyMinDiscountCents: number | null;
  policyMinDiscountBps: number | null;
  askingPriceCents: number | null;
  negotiatedPriceCents: number | null;
  maxPurchasePriceCents: number | null;
  sellerName: string | null;
  sellerPhone: string | null;
  sellerDocument: string | null;
  result: 'WITHIN_POLICY' | 'OUTSIDE_POLICY' | 'PENDING';
  notes: string | null;
  vehicleId: string | null;
  vehicle?: { id: string; status: VehicleStatus; plate: string | null } | null;
  createdAt: string;
  updatedAt: string;
  outcome: EvaluationOutcome;
}

export interface Vehicle {
  id: string;
  branchId: string;
  branch?: { id: string; name: string };
  plate: string | null;
  vin: string | null;
  renavam: string | null;
  brand: string;
  model: string;
  version: string | null;
  yearManufacture: number | null;
  yearModel: number | null;
  mileage: number | null;
  color: string | null;
  fuel: string | null;
  transmission: string | null;
  engine: string | null;
  acquisitionCents: number | null;
  fipeValueCents: number | null;
  fipeCode: string | null;
  fipeReferenceMonth: string | null;
  listPriceCents: number | null;
  entryDate: string;
  status: VehicleStatus;
  notes: string | null;
  createdByName: string;
  photos?: { id: string; position: number }[];
  events?: { id: string; type: string; data: any; userName: string; createdAt: string }[];
  evaluation?: { id: string; result: string; maxPurchasePriceCents: number | null; policyVersion: number | null; createdAt: string; userName: string } | null;
  costs?: {
    expenses: { id: string; description: string; amountCents: number; dueDate: string; status: 'OPEN' | 'PAID' | 'CANCELED'; counterparty: string | null }[];
    expensesCents: number;
    totalCostCents: number;
    expectedMarginCents: number | null;
  } | null;
  sale?: { id: string; number: number; completedAt: string } | null;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface Customer {
  id: string;
  name: string;
  document: string | null;
  phone: string | null;
  email: string | null;
  city: string | null;
  notes: string | null;
  createdAt: string;
  _count?: { sales: number };
}

export interface SalePayment {
  id?: string;
  method: import('@lojist/shared').PaymentMethod;
  amountCents: number;
  dueDate: string | null;
  installments: number;
  received: boolean;
  institution: string | null;
  notes: string | null;
  tradeInEvaluationId: string | null;
  tradeInVehicle?: { id: string; brand: string; model: string; plate: string | null } | null;
}

export interface TradeInOption {
  id: string;
  plate: string | null;
  brand: string | null;
  model: string | null;
  yearModel: number | null;
  result: 'WITHIN_POLICY' | 'OUTSIDE_POLICY' | 'PENDING';
  fipeValueCents: number | null;
  negotiatedPriceCents: number | null;
  askingPriceCents: number | null;
}

export interface Sale {
  id: string;
  number: number;
  status: import('@lojist/shared').SaleStatus;
  branch: { id: string; name: string };
  vehicleId: string;
  vehicle: { id: string; brand: string; model: string; version: string | null; yearModel: number | null; plate: string | null; status: import('@lojist/shared').VehicleStatus; listPriceCents: number | null; acquisitionCents: number | null; fipeValueCents: number | null };
  customerId: string | null;
  customer: Customer | null;
  lead?: { id: string; stage: import('@lojist/shared').LeadStage; source: import('@lojist/shared').LeadSource } | null;
  sellerId: string;
  sellerName: string;
  priceCents: number;
  notes: string | null;
  acquisitionCents: number | null;
  expensesCents: number | null;
  grossProfitCents: number | null;
  createdByName: string;
  createdAt: string;
  completedAt: string | null;
  canceledAt: string | null;
  cancelReason: string | null;
  payments: SalePayment[];
  financialEntries: { id: string; type: 'RECEIVABLE' | 'PAYABLE'; description: string; amountCents: number; dueDate: string; status: 'OPEN' | 'PAID' | 'CANCELED'; paidAt: string | null }[];
  commissions: { id: string; userId: string; userName: string; type: string; valueBps: number | null; valueCents: number | null; baseCents: number; amountCents: number; status: 'PENDING' | 'PAID' | 'CANCELED' }[];
  tradeInEvaluations: TradeInOption[];
}

export interface FinancialEntry {
  id: string;
  type: 'RECEIVABLE' | 'PAYABLE';
  description: string;
  counterparty: string | null;
  costCenter: string | null;
  amountCents: number;
  dueDate: string;
  status: 'OPEN' | 'PAID' | 'CANCELED';
  paidAt: string | null;
  paidAmountCents: number | null;
  paymentMethod: string | null;
  installmentNumber: number;
  installmentTotal: number;
  overdue: boolean;
  category: { id: string; name: string };
  branch: { id: string; name: string } | null;
  vehicle: { id: string; brand: string; model: string; plate: string | null } | null;
  sale: { id: string; number: number } | null;
}

export interface FinancialCategory {
  id: string;
  key: string | null;
  name: string;
  type: 'RECEIVABLE' | 'PAYABLE';
  isSystem: boolean;
}

export interface Lead {
  id: string;
  stage: import('@lojist/shared').LeadStage;
  source: import('@lojist/shared').LeadSource;
  branchId: string | null;
  branch?: { id: string; name: string } | null;
  customerId: string;
  customer: { id: string; name: string; phone: string | null; email: string | null };
  assignedToId: string | null;
  assignedToName: string | null;
  vehicleId: string | null;
  vehicle: { id: string; brand: string; model: string; yearModel: number | null; plate: string | null; listPriceCents: number | null; status: import('@lojist/shared').VehicleStatus } | null;
  interest: string | null;
  budgetCents: number | null;
  hasTradeIn: boolean;
  nextActionAt: string | null;
  lastInteractionAt: string | null;
  stageChangedAt: string;
  lostReason: string | null;
  createdByName: string;
  createdAt: string;
  overdue?: boolean;
  interactions?: LeadInteraction[];
  sales?: { id: string; number: number; status: 'PROPOSAL' | 'COMPLETED' | 'CANCELED'; priceCents: number; createdAt: string }[];
}

export interface LeadInteraction {
  id: string;
  type: import('@lojist/shared').InteractionType;
  content: string | null;
  scheduledAt: string | null;
  done: boolean;
  doneAt: string | null;
  userName: string;
  createdAt: string;
}

export interface CrmMetrics {
  createdThisMonth: number;
  wonThisMonth: number;
  lostThisMonth: number;
  conversionBps: number | null;
  openByStage: Partial<Record<import('@lojist/shared').LeadStage, number>>;
  bySource: { source: import('@lojist/shared').LeadSource; count: number }[];
}

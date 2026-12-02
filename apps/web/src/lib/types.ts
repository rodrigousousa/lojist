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
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

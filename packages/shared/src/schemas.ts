import { z } from 'zod';
import { ALL_PERMISSIONS } from './permissions';
import {
  COMPANY_STATUSES,
  FUEL_TYPES,
  TRANSMISSIONS,
  VEHICLE_STATUSES,
  VEHICLE_TYPES,
} from './domain';
import { isValidPlate, normalizePlate } from './plate';

const cents = z.number().int().min(0).max(2_000_000_000);
const optionalCents = cents.nullish();
const year = z.number().int().min(1900).max(2100);
const trimmed = (max: number) => z.string().trim().max(max);
const optionalText = (max: number) => trimmed(max).nullish().transform((v) => (v ? v : null));
const id = z.string().min(1).max(64);

export const plateSchema = z
  .string()
  .transform(normalizePlate)
  .refine(isValidPlate, 'Placa inválida. Use o padrão ABC1234 ou ABC1D23.');

export const passwordSchema = z
  .string()
  .min(10, 'A senha deve ter pelo menos 10 caracteres.')
  .max(128)
  .regex(/[a-zA-Z]/, 'A senha deve conter letras.')
  .regex(/[0-9]/, 'A senha deve conter números.');

// ---------- Autenticação ----------
export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('E-mail inválido.'),
  password: z.string().min(1, 'Informe a senha.').max(128),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: passwordSchema,
});

// ---------- Usuários, funções e filiais ----------
export const createUserSchema = z.object({
  name: trimmed(120).min(2, 'Informe o nome.'),
  email: z.string().trim().toLowerCase().email('E-mail inválido.'),
  password: passwordSchema,
  roleId: id,
  allBranches: z.boolean().default(false),
  branchIds: z.array(id).default([]),
});
export type CreateUserInput = z.infer<typeof createUserSchema>;

export const updateUserSchema = z.object({
  name: trimmed(120).min(2).optional(),
  roleId: id.optional(),
  isActive: z.boolean().optional(),
  allBranches: z.boolean().optional(),
  branchIds: z.array(id).optional(),
});
export type UpdateUserInput = z.infer<typeof updateUserSchema>;

export const roleSchema = z.object({
  name: trimmed(60).min(2, 'Informe o nome da função.'),
  description: optionalText(240),
  permissions: z.array(z.enum(ALL_PERMISSIONS as [string, ...string[]])).default([]),
});
export type RoleInput = z.infer<typeof roleSchema>;

export const branchSchema = z.object({
  name: trimmed(80).min(2, 'Informe o nome da filial.'),
  city: optionalText(80),
  state: z
    .string()
    .trim()
    .toUpperCase()
    .length(2, 'UF deve ter 2 letras.')
    .nullish()
    .or(z.literal('').transform(() => null)),
  address: optionalText(200),
  phone: optionalText(30),
  isActive: z.boolean().default(true),
});
export type BranchInput = z.infer<typeof branchSchema>;

export const companySettingsSchema = z.object({
  name: trimmed(120).min(2),
  tradeName: optionalText(120),
  document: optionalText(20),
  phone: optionalText(30),
  email: z.string().trim().email().nullish().or(z.literal('').transform(() => null)),
});
export type CompanySettingsInput = z.infer<typeof companySettingsSchema>;

// ---------- Política de compra ----------
export const purchasePolicySchema = z
  .object({
    marginType: z.enum(['FIXED', 'PERCENT']),
    minDiscountCents: cents.nullish(),
    minDiscountBps: z.number().int().min(0).max(9_999).nullish(),
    notes: optionalText(500),
  })
  .superRefine((v, ctx) => {
    if (v.marginType === 'FIXED' && (v.minDiscountCents === null || v.minDiscountCents === undefined)) {
      ctx.addIssue({ code: 'custom', path: ['minDiscountCents'], message: 'Informe o desconto mínimo em reais.' });
    }
    if (v.marginType === 'PERCENT' && (v.minDiscountBps === null || v.minDiscountBps === undefined)) {
      ctx.addIssue({ code: 'custom', path: ['minDiscountBps'], message: 'Informe o percentual mínimo.' });
    }
  });
export type PurchasePolicyInput = z.infer<typeof purchasePolicySchema>;

// ---------- Avaliação ----------
export const vehicleDataSchema = z.object({
  brand: optionalText(60),
  model: optionalText(120),
  version: optionalText(160),
  yearManufacture: year.nullish(),
  yearModel: year.nullish(),
  engine: optionalText(40),
  fuel: z.enum(FUEL_TYPES).nullish(),
  transmission: z.enum(TRANSMISSIONS).nullish(),
  color: optionalText(40),
  mileage: z.number().int().min(0).max(5_000_000).nullish(),
});

export const fipeSelectionSchema = z.object({
  vehicleType: z.enum(VEHICLE_TYPES).default('cars'),
  fipeCode: optionalText(20),
  fipeBrand: optionalText(80),
  fipeModel: optionalText(200),
  fipeYearModel: optionalText(40),
  fipeFuel: optionalText(40),
  fipeValueCents: optionalCents,
  fipeReferenceMonth: optionalText(40),
  /** PROVIDER = retornado pela integração FIPE; MANUAL = digitado pelo usuário. */
  fipeSource: z.enum(['PROVIDER', 'MANUAL']).nullish(),
});

export const evaluationSchema = z.object({
  plate: plateSchema.nullish(),
  branchId: id.nullish(),
  vehicle: vehicleDataSchema.default({}),
  vehicleDataSource: z.enum(['PROVIDER', 'MANUAL']).default('MANUAL'),
  plateLookupId: id.nullish(),
  fipe: fipeSelectionSchema.default({}),
  askingPriceCents: optionalCents,
  negotiatedPriceCents: optionalCents,
  notes: optionalText(1000),
});
export type EvaluationInputDto = z.infer<typeof evaluationSchema>;

export const evaluationListQuerySchema = z.object({
  result: z.enum(['WITHIN_POLICY', 'OUTSIDE_POLICY', 'PENDING']).optional(),
  search: z.string().trim().max(60).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const convertEvaluationSchema = z.object({
  branchId: id,
  acquisitionCents: optionalCents,
  listPriceCents: optionalCents,
  mileage: z.number().int().min(0).max(5_000_000).nullish(),
  status: z.enum(VEHICLE_STATUSES).default('NEGOTIATING'),
});

// ---------- Estoque ----------
export const vehicleSchema = z.object({
  branchId: id,
  plate: plateSchema.nullish(),
  vin: optionalText(20),
  renavam: optionalText(20),
  brand: trimmed(60).min(1, 'Informe a marca.'),
  model: trimmed(120).min(1, 'Informe o modelo.'),
  version: optionalText(160),
  yearManufacture: year.nullish(),
  yearModel: year.nullish(),
  mileage: z.number().int().min(0).max(5_000_000).nullish(),
  color: optionalText(40),
  fuel: z.enum(FUEL_TYPES).nullish(),
  transmission: z.enum(TRANSMISSIONS).nullish(),
  engine: optionalText(40),
  acquisitionCents: optionalCents,
  fipeValueCents: optionalCents,
  fipeCode: optionalText(20),
  fipeReferenceMonth: optionalText(40),
  listPriceCents: optionalCents,
  entryDate: z.coerce.date().nullish(),
  status: z.enum(VEHICLE_STATUSES).default('AVAILABLE'),
  notes: optionalText(2000),
});
export type VehicleInput = z.infer<typeof vehicleSchema>;
export const updateVehicleSchema = vehicleSchema.partial().omit({ branchId: true });

export const vehicleListQuerySchema = z.object({
  search: z.string().trim().max(60).optional(),
  brand: z.string().trim().max(60).optional(),
  status: z.enum(VEHICLE_STATUSES).optional(),
  branchId: id.optional(),
  yearMin: z.coerce.number().int().optional(),
  yearMax: z.coerce.number().int().optional(),
  priceMin: z.coerce.number().int().optional(),
  priceMax: z.coerce.number().int().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const transferVehicleSchema = z.object({
  toBranchId: id,
  reason: optionalText(300),
});

// ---------- Plataforma (Super Admin) ----------
export const planSchema = z.object({
  code: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{2,40}$/, 'Use letras minúsculas, números e hífen.'),
  name: trimmed(60).min(2),
  priceCents: cents,
  maxUsers: z.number().int().min(1).max(10_000),
  maxBranches: z.number().int().min(1).max(1_000),
  maxEvaluationsPerMonth: z.number().int().min(0).max(1_000_000).nullish(),
  trialDays: z.number().int().min(0).max(90).default(14),
  isActive: z.boolean().default(true),
});
export type PlanInput = z.infer<typeof planSchema>;

export const createCompanySchema = z.object({
  name: trimmed(120).min(2),
  tradeName: optionalText(120),
  document: optionalText(20),
  planId: id,
  admin: z.object({
    name: trimmed(120).min(2),
    email: z.string().trim().toLowerCase().email(),
    password: passwordSchema,
  }),
  mainBranchName: trimmed(80).default('Matriz'),
});
export type CreateCompanyInput = z.infer<typeof createCompanySchema>;

export const updateCompanyStatusSchema = z.object({
  status: z.enum(COMPANY_STATUSES),
  reason: optionalText(300),
});

export const updateCompanyPlanSchema = z.object({ planId: id });

export const auditListQuerySchema = z.object({
  entity: z.string().max(40).optional(),
  action: z.string().max(60).optional(),
  entityId: z.string().max(64).optional(),
  userId: z.string().max(64).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(30),
});

export const plateLookupSchema = z.object({ plate: plateSchema });
export const fipeTypeQuerySchema = z.object({ type: z.enum(VEHICLE_TYPES).default('cars') });

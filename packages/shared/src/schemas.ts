import { z } from 'zod';
import { ALL_PERMISSIONS } from './permissions';
import {
  COMPANY_STATUSES,
  LEAD_SOURCES,
  LEAD_STAGES,
  PAYMENT_METHODS,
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
  seller: z
    .object({ name: optionalText(120), phone: optionalText(30), document: optionalText(20) })
    .default({}),
  notes: optionalText(1000),
});
export type EvaluationInputDto = z.infer<typeof evaluationSchema>;

export const evaluationListQuerySchema = z.object({
  result: z.enum(['WITHIN_POLICY', 'OUTSIDE_POLICY', 'PENDING']).optional(),
  search: z.string().trim().max(60).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

/** Conta a pagar gerada na compra do veículo. */
export const purchasePayableSchema = z.object({
  dueDate: z.coerce.date(),
  installments: z.number().int().min(1).max(60).default(1),
  paid: z.boolean().default(false),
  paymentMethod: z.enum(PAYMENT_METHODS).nullish(),
  counterparty: optionalText(120),
});

export const convertEvaluationSchema = z.object({
  branchId: id,
  acquisitionCents: optionalCents,
  listPriceCents: optionalCents,
  mileage: z.number().int().min(0).max(5_000_000).nullish(),
  status: z.enum(VEHICLE_STATUSES).default('NEGOTIATING'),
  /** Quando informado, gera a conta a pagar ao vendedor do veículo. */
  payable: purchasePayableSchema.nullish(),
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
  payable: purchasePayableSchema.nullish(),
});
export type VehicleInput = z.infer<typeof vehicleSchema>;
export const updateVehicleSchema = vehicleSchema.partial().omit({ branchId: true, payable: true });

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

// ---------- Clientes ----------
export const customerSchema = z.object({
  name: trimmed(120).min(2, 'Informe o nome do cliente.'),
  document: optionalText(20),
  phone: optionalText(30),
  email: z.string().trim().toLowerCase().email('E-mail inválido.').nullish().or(z.literal('').transform(() => null)),
  city: optionalText(80),
  notes: optionalText(2000),
});
export type CustomerInput = z.infer<typeof customerSchema>;

export const customerListQuerySchema = z.object({
  search: z.string().trim().max(60).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

// ---------- Vendas ----------
export const salePaymentSchema = z
  .object({
    method: z.enum(PAYMENT_METHODS),
    amountCents: cents.refine((v) => v > 0, 'Informe o valor.'),
    dueDate: z.coerce.date().nullish(),
    installments: z.number().int().min(1).max(120).default(1),
    received: z.boolean().default(false),
    institution: optionalText(80),
    notes: optionalText(300),
    tradeInEvaluationId: id.nullish(),
  })
  .superRefine((p, ctx) => {
    if (p.method === 'TRADE_IN' && !p.tradeInEvaluationId) {
      ctx.addIssue({ code: 'custom', path: ['tradeInEvaluationId'], message: 'Selecione a avaliação do veículo de troca.' });
    }
  });
export type SalePaymentInput = z.infer<typeof salePaymentSchema>;

export const saleSchema = z.object({
  vehicleId: id,
  leadId: id.nullish(),
  customerId: id.nullish(),
  sellerId: id.nullish(),
  priceCents: cents.refine((v) => v > 0, 'Informe o preço de venda.'),
  payments: z.array(salePaymentSchema).max(20).default([]),
  notes: optionalText(2000),
});
export type SaleInput = z.infer<typeof saleSchema>;

export const saleListQuerySchema = z.object({
  status: z.enum(['PROPOSAL', 'COMPLETED', 'CANCELED']).optional(),
  search: z.string().trim().max(60).optional(),
  sellerId: id.optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const cancelSaleSchema = z.object({ reason: trimmed(300).min(3, 'Informe o motivo do cancelamento.') });

// ---------- Financeiro ----------
export const financialEntrySchema = z.object({
  type: z.enum(['RECEIVABLE', 'PAYABLE']),
  categoryId: id,
  branchId: id.nullish(),
  description: trimmed(200).min(2, 'Informe a descrição.'),
  counterparty: optionalText(120),
  costCenter: optionalText(60),
  amountCents: cents.refine((v) => v > 0, 'Informe o valor.'),
  dueDate: z.coerce.date(),
  installments: z.number().int().min(1).max(120).default(1),
  vehicleId: id.nullish(),
  notes: optionalText(1000),
  paid: z.boolean().default(false),
  paymentMethod: z.enum(PAYMENT_METHODS).nullish(),
});
export type FinancialEntryInput = z.infer<typeof financialEntrySchema>;

export const updateFinancialEntrySchema = z.object({
  categoryId: id.optional(),
  description: trimmed(200).min(2).optional(),
  counterparty: optionalText(120),
  costCenter: optionalText(60),
  amountCents: cents.refine((v) => v > 0).optional(),
  dueDate: z.coerce.date().optional(),
  notes: optionalText(1000),
});

export const payEntrySchema = z.object({
  paidAt: z.coerce.date().optional(),
  paidAmountCents: cents.nullish(),
  paymentMethod: z.enum(PAYMENT_METHODS).nullish(),
});

export const entryListQuerySchema = z.object({
  type: z.enum(['RECEIVABLE', 'PAYABLE']).optional(),
  status: z.enum(['OPEN', 'PAID', 'CANCELED', 'OVERDUE']).optional(),
  categoryId: id.optional(),
  branchId: id.optional(),
  vehicleId: id.optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  search: z.string().trim().max(60).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(50),
});

export const financialCategorySchema = z.object({
  name: trimmed(60).min(2),
  type: z.enum(['RECEIVABLE', 'PAYABLE']),
});

export const cashFlowQuerySchema = z.object({
  months: z.coerce.number().int().min(1).max(24).default(6),
  branchId: id.optional(),
});

/** Despesa lançada diretamente em um veículo (preparação, documentação etc.). */
export const vehicleExpenseSchema = z.object({
  description: trimmed(200).min(2, 'Informe a descrição.'),
  amountCents: cents.refine((v) => v > 0, 'Informe o valor.'),
  dueDate: z.coerce.date(),
  counterparty: optionalText(120),
  paid: z.boolean().default(false),
  paymentMethod: z.enum(PAYMENT_METHODS).nullish(),
});

// ---------- Comissões ----------
export const commissionRuleSchema = z
  .object({
    userId: id.nullish(),
    type: z.enum(['PERCENT_PRICE', 'PERCENT_PROFIT', 'FIXED']),
    valueBps: z.number().int().min(0).max(10_000).nullish(),
    valueCents: cents.nullish(),
  })
  .superRefine((v, ctx) => {
    if (v.type === 'FIXED' && (v.valueCents === null || v.valueCents === undefined)) {
      ctx.addIssue({ code: 'custom', path: ['valueCents'], message: 'Informe o valor fixo.' });
    }
    if (v.type !== 'FIXED' && (v.valueBps === null || v.valueBps === undefined)) {
      ctx.addIssue({ code: 'custom', path: ['valueBps'], message: 'Informe o percentual.' });
    }
  });
export type CommissionRuleDto = z.infer<typeof commissionRuleSchema>;

export const commissionListQuerySchema = z.object({
  status: z.enum(['PENDING', 'PAID', 'CANCELED']).optional(),
  userId: id.optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
});

// ---------- CRM ----------
export const leadSchema = z
  .object({
    customerId: id.nullish(),
    /** Cadastro rápido do cliente quando ainda não existe. */
    customer: z
      .object({
        name: trimmed(120).min(2, 'Informe o nome do cliente.'),
        phone: optionalText(30),
        email: z.string().trim().toLowerCase().email('E-mail inválido.').nullish().or(z.literal('').transform(() => null)),
      })
      .nullish(),
    source: z.enum(LEAD_SOURCES).default('OTHER'),
    branchId: id.nullish(),
    assignedToId: id.nullish(),
    vehicleId: id.nullish(),
    interest: optionalText(300),
    budgetCents: optionalCents,
    hasTradeIn: z.boolean().default(false),
    nextActionAt: z.coerce.date().nullish(),
    notes: optionalText(2000),
  })
  .superRefine((v, ctx) => {
    if (!v.customerId && !v.customer) ctx.addIssue({ code: 'custom', path: ['customer', 'name'], message: 'Selecione ou cadastre o cliente.' });
  });
export type LeadInput = z.infer<typeof leadSchema>;

export const updateLeadSchema = z.object({
  source: z.enum(LEAD_SOURCES).optional(),
  branchId: id.nullish(),
  assignedToId: id.nullish(),
  vehicleId: id.nullish(),
  interest: optionalText(300),
  budgetCents: optionalCents,
  hasTradeIn: z.boolean().optional(),
  nextActionAt: z.coerce.date().nullish(),
});

export const moveLeadSchema = z
  .object({
    stage: z.enum(LEAD_STAGES),
    lostReason: optionalText(300),
    note: optionalText(1000),
  })
  .superRefine((v, ctx) => {
    if (v.stage === 'LOST' && !v.lostReason) ctx.addIssue({ code: 'custom', path: ['lostReason'], message: 'Informe o motivo da perda.' });
    if (v.stage === 'WON') ctx.addIssue({ code: 'custom', path: ['stage'], message: 'A etapa "Venda concluída" é marcada automaticamente ao concluir a venda.' });
  });

export const leadInteractionSchema = z
  .object({
    type: z.enum(['NOTE', 'CALL', 'WHATSAPP', 'EMAIL', 'VISIT', 'TASK']),
    content: optionalText(2000),
    scheduledAt: z.coerce.date().nullish(),
  })
  .superRefine((v, ctx) => {
    if ((v.type === 'VISIT' || v.type === 'TASK') && !v.scheduledAt) ctx.addIssue({ code: 'custom', path: ['scheduledAt'], message: 'Informe a data e o horário.' });
    if (v.type !== 'VISIT' && v.type !== 'TASK' && !v.content) ctx.addIssue({ code: 'custom', path: ['content'], message: 'Descreva o contato.' });
  });

export const leadListQuerySchema = z.object({
  stage: z.enum(LEAD_STAGES).optional(),
  assignedToId: id.optional(),
  source: z.enum(LEAD_SOURCES).optional(),
  search: z.string().trim().max(60).optional(),
  /** Inclui ganhos/perdidos dos últimos N dias no quadro. */
  closedDays: z.coerce.number().int().min(0).max(365).default(30),
});

export const agendaQuerySchema = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  includeDone: z.coerce.boolean().default(false),
});

export const interactionDoneSchema = z.object({ done: z.boolean() });

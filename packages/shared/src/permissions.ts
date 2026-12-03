/**
 * Catálogo de permissões do Lojist.
 *
 * As permissões são strings estáveis no formato `modulo.acao`. Elas são
 * armazenadas nas funções (roles) de cada empresa e verificadas no backend
 * em todas as rotas. O frontend usa o mesmo catálogo apenas para esconder
 * elementos de interface — a autorização real acontece sempre na API.
 */
export const PERMISSIONS = {
  // Empresa e administração
  COMPANY_SETTINGS: 'company.settings',
  USERS_VIEW: 'users.view',
  USERS_MANAGE: 'users.manage',
  ROLES_MANAGE: 'roles.manage',
  BRANCHES_MANAGE: 'branches.manage',
  AUDIT_VIEW: 'audit.view',

  // Política de compra
  POLICY_VIEW: 'policy.view',
  POLICY_MANAGE: 'policy.manage',

  // Avaliação de veículos
  EVALUATIONS_CREATE: 'evaluations.create',
  EVALUATIONS_VIEW_ALL: 'evaluations.view_all',

  // Estoque
  INVENTORY_VIEW: 'inventory.view',
  INVENTORY_MANAGE: 'inventory.manage',
  INVENTORY_VIEW_COSTS: 'inventory.view_costs',
  INVENTORY_TRANSFER: 'inventory.transfer',

  // Clientes
  CUSTOMERS_VIEW: 'customers.view',
  CUSTOMERS_MANAGE: 'customers.manage',

  // CRM
  CRM_ACCESS: 'crm.access',
  CRM_VIEW_ALL: 'crm.view_all',
  CRM_ASSIGN: 'crm.assign',

  // Vendas
  SALES_CREATE: 'sales.create',
  SALES_VIEW_ALL: 'sales.view_all',
  SALES_COMPLETE: 'sales.complete',
  SALES_CANCEL: 'sales.cancel',

  // Financeiro e comissões
  FINANCE_VIEW: 'finance.view',
  FINANCE_MANAGE: 'finance.manage',
  COMMISSIONS_VIEW_ALL: 'commissions.view_all',
  COMMISSIONS_MANAGE: 'commissions.manage',

  // Indicadores
  DASHBOARD_VIEW: 'dashboard.view',
  DASHBOARD_FINANCIAL: 'dashboard.financial',
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const ALL_PERMISSIONS: Permission[] = Object.values(PERMISSIONS);

export interface PermissionGroup {
  module: string;
  permissions: { key: Permission; label: string; description?: string }[];
}

/** Agrupamento para exibir na tela de funções personalizadas. */
export const PERMISSION_GROUPS: PermissionGroup[] = [
  {
    module: 'Administração',
    permissions: [
      { key: PERMISSIONS.COMPANY_SETTINGS, label: 'Alterar dados da empresa' },
      { key: PERMISSIONS.USERS_VIEW, label: 'Visualizar usuários' },
      { key: PERMISSIONS.USERS_MANAGE, label: 'Cadastrar, editar e desativar usuários' },
      { key: PERMISSIONS.ROLES_MANAGE, label: 'Gerenciar funções e permissões' },
      { key: PERMISSIONS.BRANCHES_MANAGE, label: 'Gerenciar filiais' },
      { key: PERMISSIONS.AUDIT_VIEW, label: 'Visualizar histórico de atividades' },
    ],
  },
  {
    module: 'Política de compra',
    permissions: [
      { key: PERMISSIONS.POLICY_VIEW, label: 'Visualizar política de compra' },
      {
        key: PERMISSIONS.POLICY_MANAGE,
        label: 'Alterar política de compra',
        description: 'Permissão sensível: define o desconto mínimo exigido sobre a FIPE.',
      },
    ],
  },
  {
    module: 'Avaliação de veículos',
    permissions: [
      { key: PERMISSIONS.EVALUATIONS_CREATE, label: 'Realizar avaliações' },
      { key: PERMISSIONS.EVALUATIONS_VIEW_ALL, label: 'Ver avaliações de toda a equipe' },
    ],
  },
  {
    module: 'Estoque',
    permissions: [
      { key: PERMISSIONS.INVENTORY_VIEW, label: 'Consultar estoque' },
      { key: PERMISSIONS.INVENTORY_MANAGE, label: 'Cadastrar e editar veículos' },
      { key: PERMISSIONS.INVENTORY_VIEW_COSTS, label: 'Ver valores de aquisição' },
      { key: PERMISSIONS.INVENTORY_TRANSFER, label: 'Transferir veículos entre filiais' },
    ],
  },
  {
    module: 'Clientes',
    permissions: [
      { key: PERMISSIONS.CUSTOMERS_VIEW, label: 'Consultar clientes' },
      { key: PERMISSIONS.CUSTOMERS_MANAGE, label: 'Cadastrar e editar clientes' },
    ],
  },
  {
    module: 'CRM',
    permissions: [
      { key: PERMISSIONS.CRM_ACCESS, label: 'Atender leads e usar o funil de vendas' },
      { key: PERMISSIONS.CRM_VIEW_ALL, label: 'Ver leads de toda a equipe' },
      { key: PERMISSIONS.CRM_ASSIGN, label: 'Distribuir leads entre vendedores' },
    ],
  },
  {
    module: 'Vendas',
    permissions: [
      { key: PERMISSIONS.SALES_CREATE, label: 'Registrar propostas de venda' },
      { key: PERMISSIONS.SALES_VIEW_ALL, label: 'Ver vendas de toda a equipe' },
      { key: PERMISSIONS.SALES_COMPLETE, label: 'Concluir vendas', description: 'Marca o veículo como vendido e gera recebíveis e comissão.' },
      { key: PERMISSIONS.SALES_CANCEL, label: 'Cancelar vendas' },
    ],
  },
  {
    module: 'Financeiro',
    permissions: [
      { key: PERMISSIONS.FINANCE_VIEW, label: 'Ver contas, fluxo de caixa e relatórios' },
      { key: PERMISSIONS.FINANCE_MANAGE, label: 'Lançar, baixar e cancelar contas' },
      { key: PERMISSIONS.COMMISSIONS_VIEW_ALL, label: 'Ver comissões de toda a equipe' },
      { key: PERMISSIONS.COMMISSIONS_MANAGE, label: 'Definir regras de comissão' },
    ],
  },
  {
    module: 'Indicadores',
    permissions: [
      { key: PERMISSIONS.DASHBOARD_VIEW, label: 'Ver dashboard comercial' },
      { key: PERMISSIONS.DASHBOARD_FINANCIAL, label: 'Ver indicadores financeiros' },
    ],
  },
];

export const SYSTEM_ROLE_KEYS = {
  ADMIN: 'admin',
  MANAGER: 'gerente',
  SALES: 'vendedor',
  FINANCE: 'financeiro',
} as const;

export interface DefaultRole {
  key: string;
  name: string;
  description: string;
  permissions: Permission[];
}

/**
 * Funções criadas automaticamente para cada nova empresa. O ADMIN pode
 * ajustar as permissões de Gerente, Vendedor e Financeiro e criar funções
 * próprias. A função ADMIN sempre possui todas as permissões.
 */
export const DEFAULT_ROLES: DefaultRole[] = [
  {
    key: SYSTEM_ROLE_KEYS.ADMIN,
    name: 'Administrador',
    description: 'Proprietário da concessionária. Acesso total à empresa.',
    permissions: ALL_PERMISSIONS,
  },
  {
    key: SYSTEM_ROLE_KEYS.MANAGER,
    name: 'Gerente',
    description: 'Gerencia estoque, negociações e equipe.',
    permissions: [
      PERMISSIONS.USERS_VIEW,
      PERMISSIONS.POLICY_VIEW,
      PERMISSIONS.EVALUATIONS_CREATE,
      PERMISSIONS.EVALUATIONS_VIEW_ALL,
      PERMISSIONS.INVENTORY_VIEW,
      PERMISSIONS.INVENTORY_MANAGE,
      PERMISSIONS.INVENTORY_VIEW_COSTS,
      PERMISSIONS.INVENTORY_TRANSFER,
      PERMISSIONS.CUSTOMERS_VIEW,
      PERMISSIONS.CUSTOMERS_MANAGE,
      PERMISSIONS.CRM_ACCESS,
      PERMISSIONS.CRM_VIEW_ALL,
      PERMISSIONS.CRM_ASSIGN,
      PERMISSIONS.SALES_CREATE,
      PERMISSIONS.SALES_VIEW_ALL,
      PERMISSIONS.SALES_COMPLETE,
      PERMISSIONS.SALES_CANCEL,
      PERMISSIONS.COMMISSIONS_VIEW_ALL,
      PERMISSIONS.DASHBOARD_VIEW,
    ],
  },
  {
    key: SYSTEM_ROLE_KEYS.SALES,
    name: 'Vendedor',
    description: 'Atende clientes, registra negociações e consulta estoque.',
    permissions: [
      PERMISSIONS.INVENTORY_VIEW,
      PERMISSIONS.CUSTOMERS_VIEW,
      PERMISSIONS.CUSTOMERS_MANAGE,
      PERMISSIONS.CRM_ACCESS,
      PERMISSIONS.SALES_CREATE,
      PERMISSIONS.DASHBOARD_VIEW,
    ],
  },
  {
    key: SYSTEM_ROLE_KEYS.FINANCE,
    name: 'Financeiro',
    description: 'Contas a pagar e receber, fluxo de caixa e comissões.',
    permissions: [
      PERMISSIONS.INVENTORY_VIEW,
      PERMISSIONS.INVENTORY_VIEW_COSTS,
      PERMISSIONS.CUSTOMERS_VIEW,
      PERMISSIONS.SALES_VIEW_ALL,
      PERMISSIONS.FINANCE_VIEW,
      PERMISSIONS.FINANCE_MANAGE,
      PERMISSIONS.COMMISSIONS_VIEW_ALL,
      PERMISSIONS.DASHBOARD_VIEW,
      PERMISSIONS.DASHBOARD_FINANCIAL,
    ],
  },
];

export function hasPermission(granted: readonly string[], required: Permission): boolean {
  return granted.includes(required);
}

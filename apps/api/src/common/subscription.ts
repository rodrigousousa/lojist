import type { Company } from '@prisma/client';

export interface SubscriptionState {
  canOperate: boolean;
  status: Company['status'];
  trialExpired: boolean;
  message: string | null;
}

/** Regras de bloqueio por situação da assinatura. */
export function subscriptionState(
  company: Pick<Company, 'status' | 'trialEndsAt'>,
  now = new Date(),
): SubscriptionState {
  const trialExpired = company.status === 'TRIAL' && !!company.trialEndsAt && company.trialEndsAt < now;
  if (trialExpired) {
    return { canOperate: false, status: company.status, trialExpired, message: 'O período de teste terminou. Entre em contato para contratar um plano.' };
  }
  if (company.status === 'SUSPENDED') {
    return { canOperate: false, status: company.status, trialExpired, message: 'A conta da empresa está suspensa. Entre em contato com o suporte.' };
  }
  if (company.status === 'CANCELED') {
    return { canOperate: false, status: company.status, trialExpired, message: 'A assinatura da empresa foi cancelada.' };
  }
  if (company.status === 'PAST_DUE') {
    return { canOperate: true, status: company.status, trialExpired, message: 'Há um pagamento pendente. Regularize para evitar o bloqueio da conta.' };
  }
  return { canOperate: true, status: company.status, trialExpired, message: null };
}

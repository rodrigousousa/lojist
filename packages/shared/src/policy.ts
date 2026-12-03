/**
 * Cálculo da política de compra.
 *
 * Todos os valores monetários são inteiros em centavos para evitar erros de
 * ponto flutuante. Percentuais são armazenados em pontos-base (bps):
 * 1% = 100 bps, 3,5% = 350 bps.
 *
 * Esta regra representa uma política comercial definida pela concessionária.
 * Ela NÃO é garantia de lucro nem recomendação de investimento.
 */

export type MarginType = 'FIXED' | 'PERCENT';

export type EvaluationResult = 'WITHIN_POLICY' | 'OUTSIDE_POLICY' | 'PENDING';

export interface PolicyRule {
  marginType: MarginType;
  /** Desconto mínimo em centavos (quando marginType = FIXED). */
  minDiscountCents?: number | null;
  /** Desconto mínimo em pontos-base (quando marginType = PERCENT). */
  minDiscountBps?: number | null;
}

export interface PriceAnalysis {
  /** Preço analisado, em centavos. */
  priceCents: number;
  /** FIPE − preço. Negativo quando o preço está acima da FIPE. */
  discountCents: number;
  /** Desconto em relação à FIPE, em pontos-base. */
  discountBps: number;
  /** Quanto ainda falta reduzir no preço para atingir o máximo permitido. */
  remainingToNegotiateCents: number;
  result: Exclude<EvaluationResult, 'PENDING'>;
}

export interface EvaluationInput {
  fipeValueCents?: number | null;
  askingPriceCents?: number | null;
  negotiatedPriceCents?: number | null;
  policy?: PolicyRule | null;
}

export interface EvaluationOutcome {
  result: EvaluationResult;
  /** Motivos pelos quais a avaliação está pendente. */
  pendingReasons: string[];
  maxPurchasePriceCents: number | null;
  /** Desconto mínimo exigido, convertido para centavos sobre a FIPE informada. */
  requiredDiscountCents: number | null;
  asking: PriceAnalysis | null;
  negotiated: PriceAnalysis | null;
  /** Preço que define o resultado: negociado quando houver, senão o pedido. */
  decisivePrice: 'NEGOTIATED' | 'ASKING' | null;
}

const BPS_BASE = 10_000;

function isPositiveInt(v: number | null | undefined): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v > 0;
}

export function validatePolicyRule(rule: PolicyRule): string | null {
  if (rule.marginType === 'FIXED') {
    if (!Number.isInteger(rule.minDiscountCents) || (rule.minDiscountCents as number) < 0) {
      return 'Informe o desconto mínimo em reais (valor maior ou igual a zero).';
    }
    return null;
  }
  if (rule.marginType === 'PERCENT') {
    const bps = rule.minDiscountBps;
    if (!Number.isInteger(bps) || (bps as number) < 0 || (bps as number) >= BPS_BASE) {
      return 'Informe um percentual entre 0% e 99,99%.';
    }
    return null;
  }
  return 'Tipo de margem inválido.';
}

/**
 * Preço máximo de compra permitido pela política.
 *
 * - Margem fixa:      FIPE − desconto mínimo
 * - Margem percentual: FIPE × (1 − percentual)
 *
 * Na margem percentual o resultado é arredondado para baixo (centavo),
 * de forma conservadora: o máximo nunca ultrapassa o limite da política.
 */
export function maxPurchasePrice(fipeValueCents: number, policy: PolicyRule): number {
  if (policy.marginType === 'FIXED') {
    return fipeValueCents - (policy.minDiscountCents ?? 0);
  }
  const bps = policy.minDiscountBps ?? 0;
  return Math.floor((fipeValueCents * (BPS_BASE - bps)) / BPS_BASE);
}

export function analyzePrice(
  fipeValueCents: number,
  maxPriceCents: number,
  priceCents: number,
): PriceAnalysis {
  const discountCents = fipeValueCents - priceCents;
  return {
    priceCents,
    discountCents,
    discountBps: Math.round((discountCents * BPS_BASE) / fipeValueCents),
    remainingToNegotiateCents: Math.max(0, priceCents - maxPriceCents),
    result: priceCents <= maxPriceCents ? 'WITHIN_POLICY' : 'OUTSIDE_POLICY',
  };
}

export function evaluatePurchase(input: EvaluationInput): EvaluationOutcome {
  const pendingReasons: string[] = [];
  const { fipeValueCents, askingPriceCents, negotiatedPriceCents, policy } = input;

  if (!isPositiveInt(fipeValueCents)) pendingReasons.push('Valor FIPE não informado.');
  if (!policy) pendingReasons.push('A empresa ainda não configurou a política de compra.');
  else if (validatePolicyRule(policy)) pendingReasons.push('Política de compra inválida.');
  if (!isPositiveInt(askingPriceCents) && !isPositiveInt(negotiatedPriceCents)) {
    pendingReasons.push('Informe o preço pedido pelo vendedor ou o valor negociado.');
  }

  if (pendingReasons.length > 0 || !policy || !isPositiveInt(fipeValueCents)) {
    return {
      result: 'PENDING',
      pendingReasons,
      maxPurchasePriceCents:
        policy && isPositiveInt(fipeValueCents) && !validatePolicyRule(policy)
          ? maxPurchasePrice(fipeValueCents, policy)
          : null,
      requiredDiscountCents: null,
      asking: null,
      negotiated: null,
      decisivePrice: null,
    };
  }

  const maxPrice = maxPurchasePrice(fipeValueCents, policy);
  const asking = isPositiveInt(askingPriceCents)
    ? analyzePrice(fipeValueCents, maxPrice, askingPriceCents)
    : null;
  const negotiated = isPositiveInt(negotiatedPriceCents)
    ? analyzePrice(fipeValueCents, maxPrice, negotiatedPriceCents)
    : null;
  const decisive = negotiated ?? asking!;

  return {
    result: decisive.result,
    pendingReasons: [],
    maxPurchasePriceCents: maxPrice,
    requiredDiscountCents: fipeValueCents - maxPrice,
    asking,
    negotiated,
    decisivePrice: negotiated ? 'NEGOTIATED' : 'ASKING',
  };
}

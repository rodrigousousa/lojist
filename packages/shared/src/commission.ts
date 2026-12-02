/**
 * Comissão e lucro bruto de venda. Valores em centavos, percentuais em bps.
 */
export type CommissionType = 'PERCENT_PRICE' | 'PERCENT_PROFIT' | 'FIXED';

export interface CommissionRuleInput {
  type: CommissionType;
  valueBps?: number | null;
  valueCents?: number | null;
}

export interface SaleFigures {
  priceCents: number;
  acquisitionCents?: number | null;
  expensesCents?: number | null;
}

/** Lucro bruto = preço de venda − aquisição − despesas lançadas no veículo. */
export function grossProfit(s: SaleFigures): number {
  return s.priceCents - (s.acquisitionCents ?? 0) - (s.expensesCents ?? 0);
}

export interface CommissionResult {
  baseCents: number;
  amountCents: number;
}

/**
 * - PERCENT_PRICE: % sobre o preço de venda.
 * - PERCENT_PROFIT: % sobre o lucro bruto; venda com prejuízo gera comissão zero.
 * - FIXED: valor fixo por veículo vendido.
 * Arredondamento para baixo (centavo).
 */
export function computeCommission(rule: CommissionRuleInput, sale: SaleFigures): CommissionResult {
  if (rule.type === 'FIXED') {
    return { baseCents: sale.priceCents, amountCents: Math.max(0, rule.valueCents ?? 0) };
  }
  const base = rule.type === 'PERCENT_PRICE' ? sale.priceCents : Math.max(0, grossProfit(sale));
  return { baseCents: base, amountCents: Math.floor((base * (rule.valueBps ?? 0)) / 10_000) };
}

/** Soma de parcelas iguais com o resto distribuído na primeira parcela. */
export function splitInstallments(totalCents: number, count: number): number[] {
  const n = Math.max(1, Math.floor(count));
  const base = Math.floor(totalCents / n);
  const rest = totalCents - base * n;
  return Array.from({ length: n }, (_, i) => base + (i === 0 ? rest : 0));
}

/** Soma `months` meses a uma data, mantendo o dia quando possível (31/01 + 1 → 28/02). */
export function addMonths(date: Date, months: number): Date {
  const d = new Date(date.getTime());
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d;
}

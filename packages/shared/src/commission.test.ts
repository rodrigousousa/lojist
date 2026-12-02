import { describe, expect, it } from 'vitest';
import { addMonths, computeCommission, grossProfit, splitInstallments } from './commission';

const sale = { priceCents: 10_000_000, acquisitionCents: 8_500_000, expensesCents: 300_000 };

describe('comissão', () => {
  it('lucro bruto desconta aquisição e despesas', () => {
    expect(grossProfit(sale)).toBe(1_200_000);
  });
  it('percentual sobre o preço', () => {
    expect(computeCommission({ type: 'PERCENT_PRICE', valueBps: 100 }, sale)).toEqual({ baseCents: 10_000_000, amountCents: 100_000 });
  });
  it('percentual sobre o lucro', () => {
    expect(computeCommission({ type: 'PERCENT_PROFIT', valueBps: 1000 }, sale).amountCents).toBe(120_000);
  });
  it('venda com prejuízo não gera comissão sobre lucro', () => {
    expect(computeCommission({ type: 'PERCENT_PROFIT', valueBps: 1000 }, { priceCents: 100, acquisitionCents: 200 }).amountCents).toBe(0);
  });
  it('valor fixo por veículo', () => {
    expect(computeCommission({ type: 'FIXED', valueCents: 50_000 }, sale).amountCents).toBe(50_000);
  });
});

describe('parcelas e datas', () => {
  it('distribui o resto na primeira parcela', () => {
    expect(splitInstallments(1000, 3)).toEqual([334, 333, 333]);
    expect(splitInstallments(1000, 3).reduce((a, b) => a + b)).toBe(1000);
  });
  it('soma meses respeitando fim de mês', () => {
    expect(addMonths(new Date('2026-01-31T12:00:00Z'), 1).toISOString().slice(0, 10)).toBe('2026-02-28');
    expect(addMonths(new Date('2026-11-15T12:00:00Z'), 2).toISOString().slice(0, 10)).toBe('2027-01-15');
  });
});

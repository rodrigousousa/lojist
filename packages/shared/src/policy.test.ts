import { describe, expect, it } from 'vitest';
import { evaluatePurchase, maxPurchasePrice, validatePolicyRule } from './policy';

const R = (reais: number) => reais * 100;

describe('maxPurchasePrice', () => {
  it('margem fixa: FIPE − desconto mínimo', () => {
    expect(maxPurchasePrice(R(160_000), { marginType: 'FIXED', minDiscountCents: R(5_000) })).toBe(
      R(155_000),
    );
  });

  it('margem percentual: FIPE × (1 − %)', () => {
    // 5% de 160.000 = 8.000 → máximo 152.000
    expect(maxPurchasePrice(R(160_000), { marginType: 'PERCENT', minDiscountBps: 500 })).toBe(
      R(152_000),
    );
  });

  it('margem percentual arredonda para baixo (conservador)', () => {
    // 3,33% de R$ 100,01 = 3,330333 → máximo 96,679667 → 9667 centavos
    expect(maxPurchasePrice(10_001, { marginType: 'PERCENT', minDiscountBps: 333 })).toBe(9667);
  });
});

describe('evaluatePurchase — exemplo do documento de produto', () => {
  const policy = { marginType: 'FIXED' as const, minDiscountCents: R(5_000) };

  it('vendedor pede R$ 158.000: fora da política', () => {
    const out = evaluatePurchase({ fipeValueCents: R(160_000), askingPriceCents: R(158_000), policy });
    expect(out.result).toBe('OUTSIDE_POLICY');
    expect(out.maxPurchasePriceCents).toBe(R(155_000));
    expect(out.asking?.discountCents).toBe(R(2_000));
    expect(out.asking?.remainingToNegotiateCents).toBe(R(3_000));
    expect(out.requiredDiscountCents).toBe(R(5_000));
  });

  it('negociado por R$ 153.000: dentro da política', () => {
    const out = evaluatePurchase({
      fipeValueCents: R(160_000),
      askingPriceCents: R(158_000),
      negotiatedPriceCents: R(153_000),
      policy,
    });
    expect(out.result).toBe('WITHIN_POLICY');
    expect(out.decisivePrice).toBe('NEGOTIATED');
    expect(out.negotiated?.discountCents).toBe(R(7_000));
    expect(out.negotiated?.remainingToNegotiateCents).toBe(0);
    // O preço pedido continua sendo analisado e exibido separadamente
    expect(out.asking?.result).toBe('OUTSIDE_POLICY');
  });

  it('preço exatamente no limite está dentro da política', () => {
    const out = evaluatePurchase({ fipeValueCents: R(160_000), askingPriceCents: R(155_000), policy });
    expect(out.result).toBe('WITHIN_POLICY');
  });

  it('preço acima da FIPE gera desconto negativo', () => {
    const out = evaluatePurchase({ fipeValueCents: R(100_000), askingPriceCents: R(102_000), policy });
    expect(out.asking?.discountCents).toBe(-R(2_000));
    expect(out.asking?.discountBps).toBe(-200);
  });
});

describe('evaluatePurchase — pendências', () => {
  it('sem FIPE fica aguardando avaliação', () => {
    const out = evaluatePurchase({
      askingPriceCents: R(50_000),
      policy: { marginType: 'FIXED', minDiscountCents: R(5_000) },
    });
    expect(out.result).toBe('PENDING');
    expect(out.pendingReasons).toContain('Valor FIPE não informado.');
  });

  it('sem política configurada fica aguardando avaliação', () => {
    const out = evaluatePurchase({ fipeValueCents: R(50_000), askingPriceCents: R(45_000) });
    expect(out.result).toBe('PENDING');
  });

  it('sem preço informa o máximo permitido mesmo pendente', () => {
    const out = evaluatePurchase({
      fipeValueCents: R(50_000),
      policy: { marginType: 'PERCENT', minDiscountBps: 1000 },
    });
    expect(out.result).toBe('PENDING');
    expect(out.maxPurchasePriceCents).toBe(R(45_000));
  });
});

describe('validatePolicyRule', () => {
  it('rejeita percentual de 100% ou mais', () => {
    expect(validatePolicyRule({ marginType: 'PERCENT', minDiscountBps: 10_000 })).not.toBeNull();
  });
  it('rejeita desconto fixo negativo', () => {
    expect(validatePolicyRule({ marginType: 'FIXED', minDiscountCents: -1 })).not.toBeNull();
  });
  it('aceita regra válida', () => {
    expect(validatePolicyRule({ marginType: 'FIXED', minDiscountCents: 0 })).toBeNull();
  });
});

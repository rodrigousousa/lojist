import { describe, expect, it } from 'vitest';
import { formatPlate, isValidPlate, normalizePlate } from './plate';
import { parseMoneyToCents, parsePercentToBps } from './format';

describe('placas', () => {
  it('aceita padrão antigo e Mercosul', () => {
    expect(isValidPlate('abc-1234')).toBe(true);
    expect(isValidPlate('BRA2E19')).toBe(true);
    expect(isValidPlate('AB12345')).toBe(false);
  });
  it('normaliza e formata', () => {
    expect(normalizePlate(' abc-1234 ')).toBe('ABC1234');
    expect(formatPlate('abc1234')).toBe('ABC-1234');
    expect(formatPlate('bra2e19')).toBe('BRA2E19');
  });
});

describe('parse de valores', () => {
  it('moeda pt-BR', () => {
    expect(parseMoneyToCents('R$ 158.000,50')).toBe(15_800_050);
    expect(parseMoneyToCents('158000')).toBe(15_800_000);
    expect(parseMoneyToCents('158.000')).toBe(15_800_000);
    expect(parseMoneyToCents('')).toBeNull();
  });
  it('percentual', () => {
    expect(parsePercentToBps('3,5%')).toBe(350);
    expect(parsePercentToBps('10')).toBe(1000);
  });
});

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

import { coercePlate, extractPlateCandidates } from './plate';

describe('leitura de placa por OCR', () => {
  it('corrige confusões comuns pela posição', () => {
    expect(coercePlate('BRA2EI9')).toBe('BRA2E19'); // I → 1 nas posições numéricas
    expect(coercePlate('8RA2E19')).toBe('BRA2E19'); // 8 → B nas letras
    expect(coercePlate('ABC-I234')).toBe('ABC1234');
    expect(coercePlate('ABCO2S4')).toBe('ABC0254');
  });
  it('rejeita o que não pode ser placa', () => {
    expect(extractPlateCandidates('BRASIL1')).toEqual([]);
    expect(coercePlate('ARIALOJ')).toBeNull(); // correções demais
    expect(coercePlate('AB12')).toBeNull();
  });
  it('encontra a placa no meio de outros textos da placa Mercosul', () => {
    const text = 'BRASIL\nRLZ 2E26\nSAO PAULO SP';
    expect(extractPlateCandidates(text)[0]).toBe('RLZ2E26');
  });
  it('encontra placa antiga com hífen e ruído', () => {
    expect(extractPlateCandidates('“ ABC-1234 ’')[0]).toBe('ABC1234');
  });
  it('sem placa retorna lista vazia', () => {
    expect(extractPlateCandidates('CONCESSIONARIA LOJIST')).toEqual([]);
  });
});

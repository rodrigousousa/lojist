/**
 * Placas brasileiras: padrão antigo (ABC1234) e Mercosul (ABC1D23).
 */
const OLD = /^[A-Z]{3}[0-9]{4}$/;
const MERCOSUL = /^[A-Z]{3}[0-9][A-Z][0-9]{2}$/;

export function normalizePlate(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function isValidPlate(input: string): boolean {
  const p = normalizePlate(input);
  return OLD.test(p) || MERCOSUL.test(p);
}

export function formatPlate(input: string): string {
  const p = normalizePlate(input);
  if (OLD.test(p)) return `${p.slice(0, 3)}-${p.slice(3)}`;
  return p;
}

// ---------- Leitura por OCR ----------
const TO_LETTER: Record<string, string> = { '0': 'O', '1': 'I', '2': 'Z', '4': 'A', '5': 'S', '6': 'G', '7': 'T', '8': 'B' };
const TO_DIGIT: Record<string, string> = { O: '0', Q: '0', D: '0', U: '0', I: '1', L: '1', J: '1', Z: '2', S: '5', B: '8', G: '6', T: '7', A: '4' };

/**
 * Ajusta um trecho de 7 caracteres ao formato de placa usando a posição:
 * 3 letras, 1 dígito, letra ou dígito (Mercosul/antigo), 2 dígitos.
 * Retorna null se não for possível chegar a uma placa válida.
 */
export function coercePlate(raw: string, maxFixes = 2): string | null {
  const s = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (s.length !== 7) return null;
  const c = s.split('');
  let fixes = 0;
  const fix = (i: number, map: Record<string, string>) => {
    if (map[c[i]]) {
      c[i] = map[c[i]];
      fixes++;
    }
  };
  for (const i of [0, 1, 2]) fix(i, TO_LETTER);
  for (const i of [3, 5, 6]) fix(i, TO_DIGIT);
  // Muitas correções indicam que o trecho não é uma placa (ex.: palavras).
  if (fixes > maxFixes) return null;
  const plate = c.join('');
  return isValidPlate(plate) ? plate : null;
}

/** Textos impressos na placa Mercosul que não fazem parte do código. */
const PLATE_NOISE = /BRASIL|BRAZIL|MERCOSUL|MERCOSUR/g;

/**
 * Extrai placas candidatas do texto reconhecido por OCR, das mais prováveis
 * para as menos prováveis. Ignora textos como "BRASIL" e o nome da cidade.
 */
export function extractPlateCandidates(text: string): string[] {
  const found: string[] = [];
  const push = (p: string | null) => {
    if (p && !found.includes(p)) found.push(p);
  };
  const lines = text.toUpperCase().split(/\n+/);
  for (const line of lines) {
    const compact = line.replace(/[^A-Z0-9]/g, '').replace(PLATE_NOISE, ' ').replace(/ /g, '|');
    if (!compact.replace(/\|/g, '')) continue;
    // Placa exatamente válida em qualquer posição da linha
    for (const m of compact.matchAll(/(?=([A-Z]{3}[0-9][A-Z0-9][0-9]{2}))/g)) push(isValidPlate(m[1]) ? m[1] : null);
    // Janelas de 7 caracteres com correção por posição
    for (let i = 0; i + 7 <= compact.length; i++) {
      const w = compact.slice(i, i + 7);
      if (!w.includes('|')) push(coercePlate(w));
    }
  }
  return found;
}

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

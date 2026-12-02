import type { CompanyStatus } from '@lojist/shared';

export function statusTone(s: CompanyStatus) {
  return s === 'ACTIVE' ? 'ok' : s === 'TRIAL' ? 'brand' : s === 'PAST_DUE' ? 'warn' : 'bad';
}

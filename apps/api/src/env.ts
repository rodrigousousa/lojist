import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';

/**
 * Carrega variáveis de ambiente em desenvolvimento, sem sobrescrever as já
 * definidas (em produção, o Render injeta tudo pelo painel).
 *
 * Ordem: `.env.local` da raiz do monorepo (gravado por `neon env pull` /
 * `neon deploy`, com DATABASE_URL e DATABASE_URL_UNPOOLED do Neon) e depois
 * `apps/api/.env` (configuração local).
 */
export function loadLocalEnv() {
  if (process.env.NODE_ENV === 'production') return;
  const candidatos = [resolve(__dirname, '../../../.env.local'), resolve(__dirname, '../.env')];
  for (const arquivo of candidatos) {
    if (!existsSync(arquivo)) continue;
    const valores = parseEnv(readFileSync(arquivo, 'utf8'));
    for (const [chave, valor] of Object.entries(valores)) {
      if (process.env[chave] === undefined && valor !== undefined) process.env[chave] = valor;
    }
  }
}

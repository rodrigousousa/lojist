import { execSync } from 'node:child_process';

/** Aplica as migrações pendentes no banco de testes (não apaga dados). */
export default async function () {
  const url = process.env.TEST_DATABASE_URL ?? 'postgresql://lojist:lojist@localhost:5432/lojist_test?schema=public';
  execSync('npx prisma migrate deploy', { env: { ...process.env, DATABASE_URL: url, DATABASE_URL_UNPOOLED: url }, stdio: 'ignore' });
}

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Variável de ambiente obrigatória ausente: ${name}`);
  return v;
}

export function loadConfig() {
  const accessSecret = required('JWT_ACCESS_SECRET');
  if (process.env.NODE_ENV === 'production' && accessSecret.length < 32) {
    throw new Error('JWT_ACCESS_SECRET deve ter pelo menos 32 caracteres em produção.');
  }
  return {
    port: Number(process.env.PORT ?? 4000),
    webOrigin: (process.env.WEB_ORIGIN ?? 'http://localhost:3000').split(','),
    jwtAccessSecret: accessSecret,
    jwtAccessTtl: process.env.JWT_ACCESS_TTL ?? '15m',
    refreshTtlDays: Number(process.env.REFRESH_TOKEN_TTL_DAYS ?? 30),
    cookieSecure: process.env.COOKIE_SECURE === 'true',
    storageDriver: process.env.STORAGE_DRIVER ?? 'local',
    storageLocalDir: process.env.STORAGE_LOCAL_DIR ?? './uploads',
    fipeProvider: process.env.FIPE_PROVIDER ?? 'none',
    fipeApiBaseUrl: process.env.FIPE_API_BASE_URL ?? 'https://fipe.parallelum.com.br/api/v2',
    fipeApiToken: process.env.FIPE_API_TOKEN || undefined,
    plateProvider: process.env.PLATE_PROVIDER ?? 'none',
  };
}

export type AppConfig = ReturnType<typeof loadConfig>;
export const APP_CONFIG = Symbol('APP_CONFIG');

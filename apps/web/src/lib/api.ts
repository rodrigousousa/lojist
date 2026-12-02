/**
 * Cliente HTTP da API. O access token fica apenas em memória; o refresh token
 * está em cookie httpOnly (inacessível ao JavaScript). Em caso de 401, tenta
 * renovar a sessão uma única vez (requisições simultâneas compartilham a renovação).
 */

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public body: Record<string, any> = {},
  ) {
    super(message);
  }
  get code(): string | undefined {
    return this.body.code;
  }
  /** Integração externa indisponível, com continuidade manual. */
  get isIntegrationUnavailable() {
    return this.body.code === 'INTEGRATION_UNAVAILABLE' || this.body.code === 'INTEGRATION_NOT_FOUND';
  }
  fieldError(path: string): string | undefined {
    return (this.body.errors as { path: string; message: string }[] | undefined)?.find((e) => e.path === path)?.message;
  }
}

let accessToken: string | null = null;
let refreshing: Promise<boolean> | null = null;
let onSessionLost: (() => void) | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}
export function setSessionLostHandler(fn: () => void) {
  onSessionLost = fn;
}

export async function refreshSession(): Promise<boolean> {
  if (!refreshing) {
    refreshing = fetch('/api/auth/refresh', { method: 'POST', credentials: 'same-origin' })
      .then(async (res) => {
        if (!res.ok) {
          accessToken = null;
          return false;
        }
        accessToken = (await res.json()).accessToken;
        return true;
      })
      .catch(() => false)
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}

async function parse(res: Response) {
  if (res.status === 204) return null;
  const type = res.headers.get('content-type') ?? '';
  return type.includes('application/json') ? res.json() : res.text();
}

export async function api<T = any>(path: string, init: RequestInit & { json?: unknown; retry?: boolean } = {}): Promise<T> {
  const { json, retry = true, headers, ...rest } = init;
  const res = await fetch(`/api${path}`, {
    ...rest,
    credentials: 'same-origin',
    headers: {
      ...(json !== undefined ? { 'content-type': 'application/json' } : {}),
      ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}),
      ...headers,
    },
    body: json !== undefined ? JSON.stringify(json) : rest.body,
  });

  if (res.status === 401 && retry && !path.startsWith('/auth/')) {
    if (await refreshSession()) return api<T>(path, { ...init, retry: false });
    onSessionLost?.();
  }
  const body = await parse(res);
  if (!res.ok) {
    const obj = typeof body === 'object' && body ? body : {};
    throw new ApiError(res.status, obj.message ?? 'Não foi possível concluir a operação.', obj);
  }
  return body as T;
}

/** Baixa um arquivo autenticado (ex.: foto) como Object URL. */
export async function apiBlobUrl(path: string): Promise<string> {
  let res = await fetch(`/api${path}`, { headers: accessToken ? { authorization: `Bearer ${accessToken}` } : {} });
  if (res.status === 401 && (await refreshSession())) {
    res = await fetch(`/api${path}`, { headers: { authorization: `Bearer ${accessToken}` } });
  }
  if (!res.ok) throw new ApiError(res.status, 'Arquivo indisponível.');
  return URL.createObjectURL(await res.blob());
}

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return 'Falha de comunicação com o servidor. Verifique sua conexão.';
}

import { AsyncLocalStorage } from 'node:async_hooks';

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  companyId: string | null;
  platformRole: 'NONE' | 'SUPER_ADMIN';
  roleId: string | null;
  roleKey: string | null;
  roleName: string | null;
  permissions: string[];
  /** null = acesso a todas as filiais. */
  branchIds: string[] | null;
}

export interface RequestStore {
  user?: AuthenticatedUser;
  ip?: string;
  userAgent?: string;
}

const storage = new AsyncLocalStorage<RequestStore>();

export const RequestContext = {
  run<T>(store: RequestStore, fn: () => T): T {
    return storage.run(store, fn);
  },
  store(): RequestStore | undefined {
    return storage.getStore();
  },
  user(): AuthenticatedUser | undefined {
    return storage.getStore()?.user;
  },
  /** companyId do usuário autenticado; lança se não houver tenant. */
  companyId(): string {
    const id = storage.getStore()?.user?.companyId;
    if (!id) throw new Error('Operação de tenant executada sem empresa no contexto.');
    return id;
  },
};

'use client';

import { useState } from 'react';
import { useApi, qs } from '@/lib/hooks';
import type { Paged } from '@/lib/types';
import { Card, Notice, PageHeader, Select, Spinner, Table, Td, Th } from '@/components/ui';
import { Pagination, formatDate } from '@/components/domain';

interface Log { id: string; action: string; entity: string; entityId: string | null; userName: string | null; before: unknown; after: unknown; ip: string | null; createdAt: string }

const ACTIONS: Record<string, string> = {
  'policy.updated': 'Política de compra alterada',
  'user.created': 'Usuário criado',
  'user.updated': 'Usuário alterado',
  'user.role_changed': 'Função de usuário alterada',
  'user.deactivated': 'Usuário desativado',
  'role.created': 'Função criada',
  'role.permissions_changed': 'Permissões alteradas',
  'role.deleted': 'Função excluída',
  'branch.created': 'Filial criada',
  'branch.updated': 'Filial alterada',
  'company.created': 'Empresa criada',
  'company.updated': 'Dados da empresa alterados',
  'company.status_changed': 'Situação da assinatura alterada',
  'company.plan_changed': 'Plano alterado',
  'evaluation.created': 'Avaliação registrada',
  'evaluation.updated': 'Avaliação atualizada',
  'vehicle.created': 'Veículo cadastrado',
  'vehicle.purchased': 'Compra de veículo',
  'vehicle.purchased_outside_policy': 'Compra fora da política autorizada',
  'vehicle.status_changed': 'Status de veículo alterado',
  'vehicle.price_changed': 'Preço anunciado alterado',
  'vehicle.cost_changed': 'Custo de aquisição alterado',
  'vehicle.transferred': 'Veículo transferido',
  'vehicle.updated': 'Veículo alterado',
  'vehicle.photo_removed': 'Foto removida',
  'auth.password_changed': 'Senha alterada',
  'auth.locked': 'Acesso bloqueado por tentativas',
  'auth.refresh_reuse_detected': 'Sessão suspeita encerrada',
};

const FILTERS = [
  { value: '', label: 'Todas as operações' },
  { value: 'policy', label: 'Política de compra' },
  { value: 'user', label: 'Usuários' },
  { value: 'role', label: 'Permissões' },
  { value: 'vehicle', label: 'Estoque' },
  { value: 'evaluation', label: 'Avaliações' },
  { value: 'auth', label: 'Segurança' },
];

function Diff({ before, after }: { before: unknown; after: unknown }) {
  if (!before && !after) return null;
  return (
    <details className="text-xs">
      <summary className="cursor-pointer text-brand">Detalhes</summary>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        {before != null && <pre className="overflow-x-auto rounded bg-surface-2 p-2"><span className="text-muted">Antes</span>{'\n'}{JSON.stringify(before, null, 2)}</pre>}
        {after != null && <pre className="overflow-x-auto rounded bg-surface-2 p-2"><span className="text-muted">Depois</span>{'\n'}{JSON.stringify(after, null, 2)}</pre>}
      </div>
    </details>
  );
}

export default function AuditPage() {
  const [action, setAction] = useState('');
  const [page, setPage] = useState(1);
  const { data, error } = useApi<Paged<Log>>(`/audit-logs${qs({ action: action ? `${action}.` : '', page })}`);
  return (
    <>
      <PageHeader title="Auditoria" description="Registro das operações importantes: quem fez, o quê e quando." />
      <Card>
        <div className="border-b border-border p-4">
          <Select value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }} className="sm:max-w-60">
            {FILTERS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
          </Select>
        </div>
        {error && <div className="p-4"><Notice tone="bad">{error}</Notice></div>}
        {!data ? <div className="grid place-items-center py-16"><Spinner /></div> : (
          <>
            <Table>
              <thead><tr><Th>Data</Th><Th>Usuário</Th><Th>Operação</Th><Th>Detalhes</Th></tr></thead>
              <tbody>
                {data.items.map((l) => (
                  <tr key={l.id}>
                    <Td className="whitespace-nowrap text-muted">{formatDate(l.createdAt, true)}</Td>
                    <Td>{l.userName ?? 'Sistema'}</Td>
                    <Td>{ACTIONS[l.action] ?? l.action}</Td>
                    <Td className="max-w-md"><Diff before={l.before} after={l.after} /></Td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} />
          </>
        )}
      </Card>
    </>
  );
}

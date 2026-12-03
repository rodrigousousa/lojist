'use client';

import Link from 'next/link';
import { use, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { COMPANY_STATUSES, COMPANY_STATUS_LABELS, type CompanyStatus } from '@lojist/shared';
import { api, errorMessage } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { statusTone } from '@/lib/platform';
import { Badge, Button, Card, CardHeader, Field, Input, Notice, PageHeader, Select, Spinner, Table, Td, Th } from '@/components/ui';
import { formatDate } from '@/components/domain';

interface Detail {
  id: string; name: string; tradeName: string | null; document: string | null; status: CompanyStatus; statusReason: string | null;
  trialEndsAt: string | null; createdAt: string; plan: { id: string; name: string; maxUsers: number; maxBranches: number };
  branches: { id: string; name: string; isActive: boolean }[];
  users: { id: string; name: string; email: string; isActive: boolean; lastLoginAt: string | null; role: { name: string } | null }[];
  _count: { vehicles: number; evaluations: number };
}

export default function CompanyDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data, error, reload } = useApi<Detail>(`/platform/companies/${id}`);
  const plans = useApi<{ id: string; name: string; isActive: boolean }[]>('/platform/plans');
  const [status, setStatus] = useState<CompanyStatus | ''>('');
  const [reason, setReason] = useState('');
  const [planId, setPlanId] = useState('');
  const [msg, setMsg] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  if (error) return <Notice tone="bad">{error}</Notice>;
  if (!data) return <div className="grid place-items-center py-20"><Spinner /></div>;

  async function run(fn: () => Promise<unknown>, ok: string) {
    setBusy(true);
    setMsg(null);
    try {
      await fn();
      setMsg({ tone: 'ok', text: ok });
      reload();
    } catch (err) {
      setMsg({ tone: 'bad', text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Link href="/plataforma" className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-fg"><ArrowLeft className="size-4" /> Empresas</Link>
      <PageHeader
        title={data.tradeName || data.name}
        description={<span className="flex items-center gap-2"><Badge tone={statusTone(data.status)}>{COMPANY_STATUS_LABELS[data.status]}</Badge> Plano {data.plan.name} · cliente desde {formatDate(data.createdAt)}</span>}
      />
      {msg && <div className="mb-6"><Notice tone={msg.tone}>{msg.text}</Notice></div>}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <Card>
            <CardHeader title={`Usuários (${data.users.length} de ${data.plan.maxUsers})`} />
            <Table>
              <thead><tr><Th>Nome</Th><Th>Função</Th><Th>Último acesso</Th><Th>Situação</Th></tr></thead>
              <tbody>
                {data.users.map((u) => (
                  <tr key={u.id}>
                    <Td><p className="font-medium">{u.name}</p><p className="text-xs text-muted">{u.email}</p></Td>
                    <Td>{u.role?.name}</Td>
                    <Td className="text-muted">{u.lastLoginAt ? formatDate(u.lastLoginAt, true) : 'Nunca'}</Td>
                    <Td>{u.isActive ? <Badge tone="ok">Ativo</Badge> : <Badge>Inativo</Badge>}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
          <Card className="p-5 text-sm">
            <p><span className="text-muted">Filiais:</span> {data.branches.map((b) => b.name).join(', ')}</p>
            <p className="mt-1"><span className="text-muted">Uso:</span> {data._count.vehicles} veículos · {data._count.evaluations} avaliações</p>
            {data.document && <p className="mt-1"><span className="text-muted">CNPJ:</span> {data.document}</p>}
          </Card>
        </div>
        <div className="space-y-4">
          <Card>
            <CardHeader title="Situação da assinatura" description={data.statusReason ? `Motivo: ${data.statusReason}` : undefined} />
            <div className="space-y-3 p-5">
              <Field label="Nova situação">
                <Select value={status || data.status} onChange={(e) => setStatus(e.target.value as CompanyStatus)}>
                  {COMPANY_STATUSES.map((s) => <option key={s} value={s}>{COMPANY_STATUS_LABELS[s]}</option>)}
                </Select>
              </Field>
              <Field label="Motivo"><Input value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
              <Button className="w-full" variant="secondary" loading={busy} disabled={!status || status === data.status}
                onClick={() => run(() => api(`/platform/companies/${id}/status`, { method: 'PATCH', json: { status, reason } }), 'Situação atualizada.')}>
                Atualizar situação
              </Button>
              <p className="text-xs text-muted">Suspensa, cancelada ou com teste vencido: os usuários da empresa ficam bloqueados até a reativação. Os dados são preservados.</p>
            </div>
          </Card>
          <Card>
            <CardHeader title="Plano" />
            <div className="space-y-3 p-5">
              <Select value={planId || data.plan.id} onChange={(e) => setPlanId(e.target.value)}>
                {plans.data?.map((p) => <option key={p.id} value={p.id}>{p.name}{!p.isActive && ' (inativo)'}</option>)}
              </Select>
              <Button className="w-full" variant="secondary" loading={busy} disabled={!planId || planId === data.plan.id}
                onClick={() => run(() => api(`/platform/companies/${id}/plan`, { method: 'PATCH', json: { planId } }), 'Plano alterado.')}>
                Alterar plano
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}

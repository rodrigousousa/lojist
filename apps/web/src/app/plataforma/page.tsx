'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Plus } from 'lucide-react';
import { COMPANY_STATUS_LABELS, type CompanyStatus } from '@lojist/shared';
import { api, errorMessage } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { Badge, Button, Card, Field, Input, Notice, PageHeader, Select, Spinner, Stat, Table, Td, Th } from '@/components/ui';
import { Modal } from '@/components/modal';
import { formatDate } from '@/components/domain';
import { statusTone } from '@/lib/platform';

interface CompanyRow {
  id: string; name: string; tradeName: string | null; status: CompanyStatus; trialEndsAt: string | null; createdAt: string;
  plan: { id: string; code: string; name: string }; _count: { users: number; branches: number; vehicles: number; evaluations: number };
}
interface Plan { id: string; name: string; isActive: boolean }

export default function PlatformHome() {
  const companies = useApi<CompanyRow[]>('/platform/companies');
  const stats = useApi<{ companiesByStatus: Partial<Record<CompanyStatus, number>>; totalUsers: number; totalEvaluations: number }>('/platform/stats');
  const [creating, setCreating] = useState(false);
  const s = stats.data?.companiesByStatus ?? {};

  return (
    <>
      <PageHeader title="Empresas" description="Concessionárias clientes da plataforma Lojist." actions={<Button onClick={() => setCreating(true)}><Plus className="size-4" /> Nova empresa</Button>} />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Empresas ativas" value={s.ACTIVE ?? 0} />
        <Stat label="Em período de teste" value={s.TRIAL ?? 0} />
        <Stat label="Pagamento pendente ou suspensas" value={(s.PAST_DUE ?? 0) + (s.SUSPENDED ?? 0)} tone={(s.PAST_DUE ?? 0) + (s.SUSPENDED ?? 0) > 0 ? 'warn' : undefined} />
        <Stat label="Usuários ativos" value={stats.data?.totalUsers ?? '—'} hint={`${stats.data?.totalEvaluations ?? 0} avaliações registradas`} />
      </div>
      <Card>
        {!companies.data ? <div className="grid place-items-center py-16"><Spinner /></div> : (
          <Table>
            <thead><tr><Th>Empresa</Th><Th>Plano</Th><Th>Situação</Th><Th className="text-right">Usuários</Th><Th className="text-right">Veículos</Th><Th className="text-right">Avaliações</Th><Th>Cliente desde</Th></tr></thead>
            <tbody>
              {companies.data.map((c) => (
                <tr key={c.id} className="hover:bg-surface-2/60">
                  <Td><Link href={`/plataforma/empresas/${c.id}`} className="font-medium hover:underline">{c.tradeName || c.name}</Link></Td>
                  <Td>{c.plan.name}</Td>
                  <Td><Badge tone={statusTone(c.status)}>{COMPANY_STATUS_LABELS[c.status]}</Badge>{c.status === 'TRIAL' && c.trialEndsAt && <span className="ml-2 text-xs text-muted">até {formatDate(c.trialEndsAt)}</span>}</Td>
                  <Td className="tabular text-right">{c._count.users}</Td>
                  <Td className="tabular text-right">{c._count.vehicles}</Td>
                  <Td className="tabular text-right">{c._count.evaluations}</Td>
                  <Td className="text-muted">{formatDate(c.createdAt)}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
      <Modal open={creating} onClose={() => setCreating(false)} title="Nova empresa">
        {creating && <CreateCompany onDone={() => { setCreating(false); companies.reload(); stats.reload(); }} />}
      </Modal>
    </>
  );
}

function CreateCompany({ onDone }: { onDone: () => void }) {
  const plans = useApi<Plan[]>('/platform/plans');
  const [f, setF] = useState({ name: '', tradeName: '', document: '', planId: '', adminName: '', adminEmail: '', adminPassword: '' });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));
  const planId = f.planId || plans.data?.find((p) => p.isActive)?.id || '';

  async function save() {
    setSaving(true);
    setError(null);
    try {
      await api('/platform/companies', {
        method: 'POST',
        json: { name: f.name, tradeName: f.tradeName, document: f.document, planId, admin: { name: f.adminName, email: f.adminEmail, password: f.adminPassword } },
      });
      onDone();
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      {error && <Notice tone="bad">{error}</Notice>}
      <Field label="Razão social"><Input value={f.name} onChange={set('name')} /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nome fantasia"><Input value={f.tradeName} onChange={set('tradeName')} /></Field>
        <Field label="CNPJ"><Input value={f.document} onChange={set('document')} /></Field>
      </div>
      <Field label="Plano">
        <Select value={planId} onChange={set('planId')}>
          {plans.data?.filter((p) => p.isActive).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </Select>
      </Field>
      <p className="pt-2 text-xs font-semibold tracking-wide text-muted uppercase">Administrador da concessionária</p>
      <Field label="Nome"><Input value={f.adminName} onChange={set('adminName')} /></Field>
      <Field label="E-mail"><Input type="email" value={f.adminEmail} onChange={set('adminEmail')} /></Field>
      <Field label="Senha inicial" hint="Mínimo de 10 caracteres, com letras e números. Oriente o cliente a trocá-la no primeiro acesso."><Input type="password" autoComplete="new-password" value={f.adminPassword} onChange={set('adminPassword')} /></Field>
      <div className="flex justify-end"><Button onClick={save} loading={saving}>Criar empresa</Button></div>
    </div>
  );
}

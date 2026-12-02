'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { formatCents } from '@lojist/shared';
import { api, errorMessage } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { Badge, Button, Card, Field, Input, Notice, PageHeader, Spinner, Table, Td, Th } from '@/components/ui';
import { Modal } from '@/components/modal';
import { MoneyInput } from '@/components/domain';

interface Plan { id: string; code: string; name: string; priceCents: number; maxUsers: number; maxBranches: number; maxEvaluationsPerMonth: number | null; trialDays: number; isActive: boolean; _count: { companies: number } }

export default function PlansPage() {
  const plans = useApi<Plan[]>('/platform/plans');
  const [editing, setEditing] = useState<Plan | 'new' | null>(null);
  return (
    <>
      <PageHeader title="Planos" description="Planos de assinatura oferecidos às concessionárias." actions={<Button onClick={() => setEditing('new')}><Plus className="size-4" /> Novo plano</Button>} />
      <Card>
        {!plans.data ? <div className="grid place-items-center py-16"><Spinner /></div> : (
          <Table>
            <thead><tr><Th>Plano</Th><Th className="text-right">Mensalidade</Th><Th className="text-right">Usuários</Th><Th className="text-right">Filiais</Th><Th className="text-right">Avaliações/mês</Th><Th className="text-right">Teste</Th><Th className="text-right">Empresas</Th><Th /></tr></thead>
            <tbody>
              {plans.data.map((p) => (
                <tr key={p.id}>
                  <Td><span className="font-medium">{p.name}</span> <span className="font-mono text-xs text-muted">{p.code}</span> {!p.isActive && <Badge>Inativo</Badge>}</Td>
                  <Td className="tabular text-right">{formatCents(p.priceCents)}</Td>
                  <Td className="tabular text-right">{p.maxUsers}</Td>
                  <Td className="tabular text-right">{p.maxBranches}</Td>
                  <Td className="tabular text-right">{p.maxEvaluationsPerMonth ?? 'Ilimitadas'}</Td>
                  <Td className="tabular text-right">{p.trialDays} dias</Td>
                  <Td className="tabular text-right">{p._count.companies}</Td>
                  <Td className="text-right"><Button size="sm" variant="ghost" onClick={() => setEditing(p)}>Editar</Button></Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing === 'new' ? 'Novo plano' : 'Editar plano'}>
        {editing && <PlanForm plan={editing === 'new' ? null : editing} onDone={() => { setEditing(null); plans.reload(); }} />}
      </Modal>
    </>
  );
}

function PlanForm({ plan, onDone }: { plan: Plan | null; onDone: () => void }) {
  const [f, setF] = useState({ code: plan?.code ?? '', name: plan?.name ?? '', maxUsers: String(plan?.maxUsers ?? 3), maxBranches: String(plan?.maxBranches ?? 1), maxEvaluationsPerMonth: plan?.maxEvaluationsPerMonth?.toString() ?? '', trialDays: String(plan?.trialDays ?? 14), isActive: plan?.isActive ?? true });
  const [price, setPrice] = useState<number | null>(plan?.priceCents ?? null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));
  async function save() {
    setSaving(true);
    setError(null);
    const json = { code: f.code, name: f.name, priceCents: price ?? 0, maxUsers: Number(f.maxUsers), maxBranches: Number(f.maxBranches), maxEvaluationsPerMonth: f.maxEvaluationsPerMonth ? Number(f.maxEvaluationsPerMonth) : null, trialDays: Number(f.trialDays), isActive: f.isActive };
    try {
      if (plan) await api(`/platform/plans/${plan.id}`, { method: 'PUT', json });
      else await api('/platform/plans', { method: 'POST', json });
      onDone();
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  }
  return (
    <div className="space-y-4">
      {error && <Notice tone="bad">{error}</Notice>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nome"><Input value={f.name} onChange={set('name')} /></Field>
        <Field label="Código"><Input value={f.code} onChange={set('code')} className="font-mono" /></Field>
        <Field label="Mensalidade"><MoneyInput value={price} onChange={setPrice} /></Field>
        <Field label="Dias de teste"><Input inputMode="numeric" value={f.trialDays} onChange={set('trialDays')} /></Field>
        <Field label="Máx. usuários"><Input inputMode="numeric" value={f.maxUsers} onChange={set('maxUsers')} /></Field>
        <Field label="Máx. filiais"><Input inputMode="numeric" value={f.maxBranches} onChange={set('maxBranches')} /></Field>
        <Field label="Avaliações por mês" hint="Vazio = ilimitadas"><Input inputMode="numeric" value={f.maxEvaluationsPerMonth} onChange={set('maxEvaluationsPerMonth')} /></Field>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.isActive} onChange={(e) => setF((s) => ({ ...s, isActive: e.target.checked }))} /> Disponível para novas empresas</label>
      <div className="flex justify-end"><Button onClick={save} loading={saving}>Salvar</Button></div>
    </div>
  );
}

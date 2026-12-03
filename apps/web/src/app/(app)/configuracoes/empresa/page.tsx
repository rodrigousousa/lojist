'use client';

import { useEffect, useState } from 'react';
import { COMPANY_STATUS_LABELS, type CompanyStatus } from '@lojist/shared';
import { api, errorMessage } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { useAuth } from '@/lib/auth';
import { Badge, Button, Card, CardHeader, Field, Input, Notice, PageHeader, Spinner } from '@/components/ui';
import { formatDate } from '@/components/domain';

interface Company { id: string; name: string; tradeName: string | null; document: string | null; phone: string | null; email: string | null; status: CompanyStatus; trialEndsAt: string | null; plan: { name: string; maxUsers: number; maxBranches: number } }

export default function CompanyPage() {
  const { data, reload } = useApi<Company>('/company');
  const { reload: reloadSession } = useAuth();
  const [f, setF] = useState({ name: '', tradeName: '', document: '', phone: '', email: '' });
  const [msg, setMsg] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (data) setF({ name: data.name, tradeName: data.tradeName ?? '', document: data.document ?? '', phone: data.phone ?? '', email: data.email ?? '' });
  }, [data]);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));

  async function save() {
    setSaving(true);
    setMsg(null);
    try {
      await api('/company', { method: 'PUT', json: f });
      setMsg({ tone: 'ok', text: 'Dados atualizados.' });
      reload();
      reloadSession();
    } catch (err) {
      setMsg({ tone: 'bad', text: errorMessage(err) });
    } finally {
      setSaving(false);
    }
  }

  if (!data) return <div className="grid place-items-center py-20"><Spinner /></div>;
  return (
    <>
      <PageHeader title="Empresa" description="Dados cadastrais e assinatura." />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card>
          <CardHeader title="Dados cadastrais" />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Field label="Razão social"><Input value={f.name} onChange={set('name')} /></Field>
            <Field label="Nome fantasia"><Input value={f.tradeName} onChange={set('tradeName')} /></Field>
            <Field label="CNPJ"><Input value={f.document} onChange={set('document')} /></Field>
            <Field label="Telefone"><Input value={f.phone} onChange={set('phone')} /></Field>
            <Field label="E-mail" className="sm:col-span-2"><Input type="email" value={f.email} onChange={set('email')} /></Field>
            {msg && <div className="sm:col-span-2"><Notice tone={msg.tone}>{msg.text}</Notice></div>}
            <div><Button onClick={save} loading={saving}>Salvar</Button></div>
          </div>
        </Card>
        <Card className="self-start">
          <CardHeader title="Assinatura" />
          <dl className="space-y-3 p-5 text-sm">
            <div className="flex justify-between"><dt className="text-muted">Plano</dt><dd className="font-medium">{data.plan.name}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Situação</dt><dd><Badge tone={data.status === 'ACTIVE' ? 'ok' : data.status === 'TRIAL' ? 'brand' : 'warn'}>{COMPANY_STATUS_LABELS[data.status]}</Badge></dd></div>
            {data.status === 'TRIAL' && <div className="flex justify-between"><dt className="text-muted">Teste até</dt><dd>{formatDate(data.trialEndsAt)}</dd></div>}
            <div className="flex justify-between"><dt className="text-muted">Usuários</dt><dd>até {data.plan.maxUsers}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Filiais</dt><dd>até {data.plan.maxBranches}</dd></div>
          </dl>
          <p className="px-5 pb-5 text-xs text-muted">Para alterar o plano, fale com o suporte Lojist.</p>
        </Card>
      </div>
    </>
  );
}

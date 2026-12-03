'use client';

import { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { PERMISSIONS, formatCents, maxPurchasePrice, parsePercentToBps, type MarginType } from '@lojist/shared';
import { api, errorMessage } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { useAuth } from '@/lib/auth';
import type { Policy } from '@/lib/types';
import { Badge, Button, Card, CardHeader, Field, Input, Notice, PageHeader, Spinner, Table, Td, Textarea, Th } from '@/components/ui';
import { MoneyInput, formatDate, policyLabel } from '@/components/domain';

const EXAMPLE_FIPE = 16_000_000;

export default function PolicyPage() {
  const { can } = useAuth();
  const canManage = can(PERMISSIONS.POLICY_MANAGE);
  const current = useApi<{ policy: Policy | null }>('/purchase-policy');
  const history = useApi<Policy[]>('/purchase-policy/history');

  const [type, setType] = useState<MarginType>('FIXED');
  const [fixed, setFixed] = useState<number | null>(null);
  const [percent, setPercent] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(null);

  useEffect(() => {
    const p = current.data?.policy;
    if (!p) return;
    setType(p.marginType);
    setFixed(p.minDiscountCents);
    setPercent(p.minDiscountBps != null ? (p.minDiscountBps / 100).toString().replace('.', ',') : '');
  }, [current.data]);

  const bps = parsePercentToBps(percent);
  const draft = type === 'FIXED' ? { marginType: type, minDiscountCents: fixed ?? 0 } : { marginType: type, minDiscountBps: bps ?? 0 };
  const exampleMax = maxPurchasePrice(EXAMPLE_FIPE, draft);

  async function save() {
    setSaving(true);
    setMsg(null);
    try {
      await api('/purchase-policy', { method: 'PUT', json: type === 'FIXED' ? { marginType: type, minDiscountCents: fixed, notes } : { marginType: type, minDiscountBps: bps, notes } });
      setMsg({ tone: 'ok', text: 'Nova política salva. Ela vale para as próximas avaliações; as anteriores mantêm a regra da época.' });
      setNotes('');
      current.reload();
      history.reload();
    } catch (err) {
      setMsg({ tone: 'bad', text: errorMessage(err) });
    } finally {
      setSaving(false);
    }
  }

  if (current.loading && !current.data) return <div className="grid place-items-center py-20"><Spinner /></div>;
  const p = current.data?.policy;

  return (
    <>
      <PageHeader title="Política de compra" description="Desconto mínimo em relação à FIPE que a loja exige para comprar um veículo." />
      {!p && <div className="mb-6"><Notice tone="warn" title="Política não configurada">Enquanto a política não for definida, as avaliações ficam como &ldquo;Aguardando avaliação&rdquo;.</Notice></div>}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Card>
          <CardHeader
            title={p ? `Política vigente · v${p.version}` : 'Definir política'}
            description={p ? `${policyLabel(p)} — definida por ${p.createdByName} em ${formatDate(p.createdAt, true)}` : undefined}
            action={!canManage && <Badge><ShieldCheck className="size-3" /> Somente leitura</Badge>}
          />
          <div className="space-y-5 p-5">
            <fieldset disabled={!canManage} className="space-y-5">
              <div className="grid gap-3 sm:grid-cols-2">
                {(['FIXED', 'PERCENT'] as const).map((t) => (
                  <label key={t} className={`cursor-pointer rounded-lg border p-4 ${type === t ? 'border-brand bg-brand-soft' : 'border-border'}`}>
                    <input type="radio" name="type" className="sr-only" checked={type === t} onChange={() => setType(t)} />
                    <p className="text-sm font-medium">{t === 'FIXED' ? 'Valor fixo' : 'Percentual'}</p>
                    <p className="mt-1 text-xs text-muted">{t === 'FIXED' ? 'Ex.: comprar somente R$ 5.000 abaixo da FIPE.' : 'Ex.: comprar somente 5% abaixo da FIPE.'}</p>
                  </label>
                ))}
              </div>
              {type === 'FIXED' ? (
                <Field label="Desconto mínimo sobre a FIPE" className="max-w-xs"><MoneyInput value={fixed} onChange={setFixed} /></Field>
              ) : (
                <Field label="Desconto mínimo sobre a FIPE (%)" className="max-w-xs" hint="Até duas casas decimais, ex.: 3,5">
                  <Input inputMode="decimal" value={percent} onChange={(e) => setPercent(e.target.value.replace(/[^\d,.]/g, ''))} placeholder="5" />
                </Field>
              )}
              {canManage && <Field label="Motivo da alteração (opcional)"><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Registrado no histórico da política." /></Field>}
            </fieldset>
            {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
            {canManage && <Button onClick={save} loading={saving}>Salvar nova versão</Button>}
          </div>
        </Card>

        <Card className="self-start">
          <CardHeader title="Simulação" description="Como a regra se aplica a um veículo." />
          <dl className="divide-y divide-border px-5 py-2 text-sm">
            <div className="flex justify-between py-2.5"><dt className="text-muted">Valor FIPE</dt><dd className="tabular">{formatCents(EXAMPLE_FIPE)}</dd></div>
            <div className="flex justify-between py-2.5"><dt className="text-muted">Desconto exigido</dt><dd className="tabular">{formatCents(EXAMPLE_FIPE - exampleMax)}</dd></div>
            <div className="flex justify-between py-2.5"><dt className="text-muted">Preço máximo de compra</dt><dd className="tabular font-semibold">{formatCents(exampleMax)}</dd></div>
          </dl>
          <p className="px-5 pb-4 text-xs text-muted">{type === 'FIXED' ? 'Preço máximo = FIPE − desconto mínimo.' : 'Preço máximo = FIPE × (1 − percentual).'}</p>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader title="Histórico de alterações" description="Toda alteração cria uma nova versão. Avaliações antigas continuam mostrando a regra vigente quando foram feitas." />
        <Table>
          <thead><tr><Th>Versão</Th><Th>Regra</Th><Th>Definida por</Th><Th>Vigência</Th><Th className="text-right">Avaliações</Th><Th>Motivo</Th></tr></thead>
          <tbody>
            {history.data?.map((h) => (
              <tr key={h.id}>
                <Td>v{h.version} {h.isCurrent && <Badge tone="ok" className="ml-1">Vigente</Badge>}</Td>
                <Td>{policyLabel(h)}</Td>
                <Td className="text-muted">{h.createdByName}</Td>
                <Td className="text-muted">{formatDate(h.createdAt, true)}{h.supersededAt && ` até ${formatDate(h.supersededAt, true)}`}</Td>
                <Td className="tabular text-right">{h._count?.evaluations ?? 0}</Td>
                <Td className="max-w-64 truncate text-muted">{h.notes ?? '—'}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </>
  );
}

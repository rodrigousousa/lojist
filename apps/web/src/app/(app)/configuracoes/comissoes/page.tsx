'use client';

import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { COMMISSION_TYPE_LABELS, computeCommission, formatBps, formatCents, parsePercentToBps, type CommissionType } from '@lojist/shared';
import { api, errorMessage } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { Button, Card, CardHeader, Field, Input, Notice, PageHeader, Select, Spinner, Table, Td, Th } from '@/components/ui';
import { MoneyInput } from '@/components/domain';

interface Rule { id: string; userId: string | null; type: CommissionType; valueBps: number | null; valueCents: number | null; userName?: string }
interface Rules { default: Rule | null; overrides: Rule[] }

const describe = (r: Pick<Rule, 'type' | 'valueBps' | 'valueCents'>) =>
  r.type === 'FIXED' ? `${formatCents(r.valueCents)} por veículo` : `${formatBps(r.valueBps)} ${r.type === 'PERCENT_PRICE' ? 'do preço de venda' : 'do lucro bruto'}`;

export default function CommissionRulesPage() {
  const rules = useApi<Rules>('/commissions/rules');
  const users = useApi<{ id: string; name: string; isActive: boolean }[]>('/users');
  if (!rules.data) return <div className="grid place-items-center py-20"><Spinner /></div>;
  const withOverride = new Set(rules.data.overrides.map((o) => o.userId));
  return (
    <>
      <PageHeader title="Regras de comissão" description="A comissão é calculada automaticamente quando a venda é concluída e gera uma conta a pagar com vencimento no dia 5 do mês seguinte." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Regra padrão da loja" description={rules.data.default ? `Atual: ${describe(rules.data.default)}` : 'Sem regra: nenhuma comissão será gerada.'} />
          <div className="p-5"><RuleEditor initial={rules.data.default} onSaved={rules.reload} /></div>
        </Card>
        <Card>
          <CardHeader title="Exceções por vendedor" description="Substituem a regra padrão para o vendedor escolhido." />
          <div className="space-y-4 p-5">
            <RuleEditor initial={null} users={users.data?.filter((u) => u.isActive && !withOverride.has(u.id)) ?? []} onSaved={rules.reload} />
          </div>
          {rules.data.overrides.length > 0 && (
            <Table>
              <thead><tr><Th>Vendedor</Th><Th>Regra</Th><Th /></tr></thead>
              <tbody>
                {rules.data.overrides.map((o) => (
                  <tr key={o.id}>
                    <Td className="font-medium">{o.userName}</Td>
                    <Td>{describe(o)}</Td>
                    <Td className="text-right">
                      <Button size="sm" variant="ghost" aria-label="Remover exceção" onClick={async () => { await api(`/commissions/rules/users/${o.userId}`, { method: 'DELETE' }); rules.reload(); }}><Trash2 className="size-4" /></Button>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>
      </div>
    </>
  );
}

function RuleEditor({ initial, users, onSaved }: { initial: Rule | null; users?: { id: string; name: string }[]; onSaved: () => void }) {
  const [type, setType] = useState<CommissionType>(initial?.type ?? 'PERCENT_PROFIT');
  const [percent, setPercent] = useState(initial?.valueBps != null ? String(initial.valueBps / 100).replace('.', ',') : '');
  const [fixed, setFixed] = useState<number | null>(initial?.valueCents ?? null);
  const [userId, setUserId] = useState('');
  const [msg, setMsg] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (users && !userId && users[0]) setUserId(users[0].id); }, [users, userId]);

  const bps = parsePercentToBps(percent);
  const example = computeCommission({ type, valueBps: bps, valueCents: fixed }, { priceCents: 10_000_000, acquisitionCents: 8_500_000, expensesCents: 300_000 });

  async function save() {
    setBusy(true);
    setMsg(null);
    try {
      await api('/commissions/rules', { method: 'PUT', json: { userId: users ? userId : null, type, valueBps: type === 'FIXED' ? null : bps, valueCents: type === 'FIXED' ? fixed : null } });
      setMsg({ tone: 'ok', text: 'Regra salva. Vale para as próximas vendas concluídas.' });
      onSaved();
    } catch (err) {
      setMsg({ tone: 'bad', text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  if (users && users.length === 0) return <p className="text-sm text-muted">Todos os usuários ativos já possuem exceção.</p>;
  return (
    <div className="space-y-4">
      {users && (
        <Field label="Vendedor">
          <Select value={userId} onChange={(e) => setUserId(e.target.value)}>
            {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </Select>
        </Field>
      )}
      <Field label="Tipo">
        <Select value={type} onChange={(e) => setType(e.target.value as CommissionType)}>
          {(Object.keys(COMMISSION_TYPE_LABELS) as CommissionType[]).map((t) => <option key={t} value={t}>{COMMISSION_TYPE_LABELS[t]}</option>)}
        </Select>
      </Field>
      {type === 'FIXED' ? (
        <Field label="Valor por veículo"><MoneyInput value={fixed} onChange={setFixed} /></Field>
      ) : (
        <Field label="Percentual (%)"><Input inputMode="decimal" value={percent} onChange={(e) => setPercent(e.target.value.replace(/[^\d,.]/g, ''))} placeholder="Ex.: 10" /></Field>
      )}
      <p className="rounded-lg bg-surface-2 p-3 text-xs text-muted">Exemplo: venda de R$ 100.000, aquisição de R$ 85.000 e R$ 3.000 de despesas (lucro de R$ 12.000) → comissão de <strong className="text-fg">{formatCents(example.amountCents)}</strong>.</p>
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      <Button onClick={save} loading={busy}>{users ? 'Adicionar exceção' : 'Salvar regra padrão'}</Button>
    </div>
  );
}

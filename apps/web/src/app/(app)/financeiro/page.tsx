'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Plus } from 'lucide-react';
import { PAYMENT_METHODS, PAYMENT_METHOD_LABELS, PERMISSIONS, formatCents, type PaymentMethod } from '@lojist/shared';
import { api, errorMessage } from '@/lib/api';
import { useApi, useDebounced, qs } from '@/lib/hooks';
import { useAuth } from '@/lib/auth';
import type { FinancialCategory, FinancialEntry, Paged } from '@/lib/types';
import { Button, Card, CardHeader, EmptyState, Field, Input, Notice, PageHeader, Select, Spinner, Stat, Table, Td, Th } from '@/components/ui';
import { Modal } from '@/components/modal';
import { EntryStatusBadge, MoneyInput, Pagination, formatDay, todayInput } from '@/components/domain';
import { cn } from '@/lib/cn';

type EntriesResponse = Paged<FinancialEntry> & { totals: { receivableOpen: number; receivablePaid: number; payableOpen: number; payablePaid: number } };
interface Summary { receivableOpen: { amountCents: number; count: number }; receivableOverdue: { amountCents: number; count: number }; payableOpen: { amountCents: number; count: number }; payableOverdue: { amountCents: number; count: number } }

export default function FinancePage() {
  const [tab, setTab] = useState<'contas' | 'fluxo'>('contas');
  const summary = useApi<Summary>('/finance/summary');
  const s = summary.data;
  return (
    <>
      <PageHeader title="Financeiro" description="Contas a pagar e a receber, geradas automaticamente pelas compras, vendas e comissões, e lançamentos manuais." />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="A receber (em aberto)" value={formatCents(s?.receivableOpen.amountCents ?? 0)} hint={`${s?.receivableOpen.count ?? 0} lançamento(s)`} />
        <Stat label="Recebimentos vencidos" value={formatCents(s?.receivableOverdue.amountCents ?? 0)} tone={s?.receivableOverdue.count ? 'bad' : undefined} hint={`${s?.receivableOverdue.count ?? 0} lançamento(s)`} />
        <Stat label="A pagar (em aberto)" value={formatCents(s?.payableOpen.amountCents ?? 0)} hint={`${s?.payableOpen.count ?? 0} lançamento(s)`} />
        <Stat label="Pagamentos vencidos" value={formatCents(s?.payableOverdue.amountCents ?? 0)} tone={s?.payableOverdue.count ? 'bad' : undefined} hint={`${s?.payableOverdue.count ?? 0} lançamento(s)`} />
      </div>
      <div className="mb-4 inline-flex rounded-lg border border-border bg-surface p-0.5 text-sm">
        <button onClick={() => setTab('contas')} className={cn('rounded-md px-4 py-1.5', tab === 'contas' ? 'bg-surface-2 font-medium' : 'text-muted')}>Contas</button>
        <button onClick={() => setTab('fluxo')} className={cn('rounded-md px-4 py-1.5', tab === 'fluxo' ? 'bg-surface-2 font-medium' : 'text-muted')}>Fluxo de caixa</button>
      </div>
      {tab === 'contas' ? <Entries onChange={summary.reload} /> : <CashFlow />}
    </>
  );
}

function Entries({ onChange }: { onChange: () => void }) {
  const { can, session } = useAuth();
  const canManage = can(PERMISSIONS.FINANCE_MANAGE);
  const [type, setType] = useState('');
  const [status, setStatus] = useState('OPEN');
  const [categoryId, setCategoryId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const q = useDebounced(search);
  const categories = useApi<FinancialCategory[]>('/finance/categories');
  const { data, error, reload } = useApi<EntriesResponse>(`/finance/entries${qs({ type, status, categoryId, from, to: to ? `${to}T23:59:59` : '', search: q, page })}`);
  const [creating, setCreating] = useState(false);
  const [paying, setPaying] = useState<FinancialEntry | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const refresh = () => { reload(); onChange(); };
  const reset = () => setPage(1);

  async function action(e: FinancialEntry, kind: 'cancel' | 'reopen') {
    const question = kind === 'cancel' ? `Cancelar "${e.description}"?` : `Estornar a baixa de "${e.description}"?`;
    if (!confirm(question)) return;
    setActionError(null);
    try {
      await api(`/finance/entries/${e.id}/${kind}`, { method: 'POST' });
      refresh();
    } catch (err) {
      setActionError(errorMessage(err));
    }
  }

  return (
    <Card>
      <div className="flex flex-col gap-3 border-b border-border p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-lg border border-border p-0.5 text-sm">
            {[['', 'Todas'], ['RECEIVABLE', 'A receber'], ['PAYABLE', 'A pagar']].map(([v, l]) => (
              <button key={v} onClick={() => { setType(v); setCategoryId(''); reset(); }} className={cn('rounded-md px-3 py-1.5', type === v ? 'bg-surface-2 font-medium' : 'text-muted')}>{l}</button>
            ))}
          </div>
          {canManage && <Button onClick={() => setCreating(true)}><Plus className="size-4" /> Novo lançamento</Button>}
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <Select value={status} onChange={(e) => { setStatus(e.target.value); reset(); }}>
            <option value="OPEN">Em aberto</option>
            <option value="OVERDUE">Vencidas</option>
            <option value="PAID">Pagas / recebidas</option>
            <option value="CANCELED">Canceladas</option>
            <option value="">Todas (exceto canceladas)</option>
          </Select>
          <Select value={categoryId} onChange={(e) => { setCategoryId(e.target.value); reset(); }}>
            <option value="">Todas as categorias</option>
            {categories.data?.filter((c) => !type || c.type === type).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
          <Input type="date" value={from} onChange={(e) => { setFrom(e.target.value); reset(); }} aria-label="Vencimento a partir de" title="Vencimento a partir de" />
          <Input type="date" value={to} onChange={(e) => { setTo(e.target.value); reset(); }} aria-label="Vencimento até" title="Vencimento até" />
          <Input placeholder="Descrição ou favorecido" value={search} onChange={(e) => { setSearch(e.target.value); reset(); }} className="col-span-2 lg:col-span-1" />
        </div>
      </div>
      {(error || actionError) && <div className="p-4"><Notice tone="bad">{error ?? actionError}</Notice></div>}
      {!data ? <div className="grid place-items-center py-16"><Spinner /></div> : data.items.length === 0 ? (
        <EmptyState title="Nenhum lançamento encontrado" description="Compras, vendas e comissões geram lançamentos automaticamente." />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 border-b border-border px-4 py-3 text-xs sm:flex sm:gap-6">
            <span>A receber: <strong className="tabular">{formatCents(data.totals.receivableOpen + data.totals.receivablePaid)}</strong></span>
            <span>A pagar: <strong className="tabular">{formatCents(data.totals.payableOpen + data.totals.payablePaid)}</strong></span>
          </div>
          <ul className="divide-y divide-border md:hidden">
            {data.items.map((e) => (
              <li key={e.id} className="px-4 py-3">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-medium">{e.description}</p>
                  <span className={cn('tabular text-sm font-semibold', e.type === 'RECEIVABLE' ? 'text-ok' : 'text-fg')}>{e.type === 'PAYABLE' ? '−' : '+'}{formatCents(e.amountCents)}</span>
                </div>
                <div className="mt-1 flex items-center justify-between gap-2 text-xs text-muted">
                  <span>{formatDay(e.dueDate)} · {e.category.name}</span>
                  <EntryStatusBadge status={e.status} overdue={e.overdue} />
                </div>
                {canManage && e.status === 'OPEN' && <Button size="sm" variant="secondary" className="mt-2" onClick={() => setPaying(e)}>{e.type === 'RECEIVABLE' ? 'Receber' : 'Pagar'}</Button>}
              </li>
            ))}
          </ul>
          <div className="hidden md:block">
            <Table>
              <thead><tr><Th>Vencimento</Th><Th>Descrição</Th><Th>Categoria</Th><Th>Favorecido</Th><Th className="text-right">Valor</Th><Th>Situação</Th><Th /></tr></thead>
              <tbody>
                {data.items.map((e) => (
                  <tr key={e.id}>
                    <Td className="whitespace-nowrap">{formatDay(e.dueDate)}</Td>
                    <Td>
                      <p>{e.description}</p>
                      <p className="text-xs text-muted">
                        {e.sale && <Link className="text-brand" href={`/vendas/${e.sale.id}`}>Venda #{e.sale.number}</Link>}
                        {!e.sale && e.vehicle && <Link className="text-brand" href={`/estoque/${e.vehicle.id}`}>{e.vehicle.brand} {e.vehicle.model}</Link>}
                        {e.status === 'PAID' && e.paidAt && ` · pago em ${formatDay(e.paidAt)}${e.paymentMethod ? ` (${PAYMENT_METHOD_LABELS[e.paymentMethod as PaymentMethod]})` : ''}`}
                      </p>
                    </Td>
                    <Td className="text-muted">{e.category.name}</Td>
                    <Td className="text-muted">{e.counterparty ?? '—'}</Td>
                    <Td className={cn('tabular text-right font-medium whitespace-nowrap', e.type === 'RECEIVABLE' && 'text-ok')}>{e.type === 'PAYABLE' ? '−' : '+'}{formatCents(e.amountCents)}</Td>
                    <Td><EntryStatusBadge status={e.status} overdue={e.overdue} /></Td>
                    <Td className="whitespace-nowrap text-right">
                      {canManage && e.status === 'OPEN' && (
                        <>
                          <Button size="sm" variant="secondary" onClick={() => setPaying(e)}>{e.type === 'RECEIVABLE' ? 'Receber' : 'Pagar'}</Button>
                          {!e.sale && <Button size="sm" variant="ghost" onClick={() => action(e, 'cancel')}>Cancelar</Button>}
                        </>
                      )}
                      {canManage && e.status === 'PAID' && <Button size="sm" variant="ghost" onClick={() => action(e, 'reopen')}>Estornar</Button>}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
          <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} />
        </>
      )}
      <Modal open={creating} onClose={() => setCreating(false)} title="Novo lançamento">
        {creating && <EntryForm categories={categories.data ?? []} branches={session?.branches ?? []} onDone={() => { setCreating(false); refresh(); }} />}
      </Modal>
      <Modal open={!!paying} onClose={() => setPaying(null)} title={paying?.type === 'RECEIVABLE' ? 'Registrar recebimento' : 'Registrar pagamento'}>
        {paying && <PayForm entry={paying} onDone={() => { setPaying(null); refresh(); }} />}
      </Modal>
    </Card>
  );
}

function PayForm({ entry, onDone }: { entry: FinancialEntry; onDone: () => void }) {
  const [paidAt, setPaidAt] = useState(todayInput());
  const [amount, setAmount] = useState<number | null>(entry.amountCents);
  const [method, setMethod] = useState<PaymentMethod | ''>('PIX');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function go() {
    setBusy(true);
    setError(null);
    try {
      await api(`/finance/entries/${entry.id}/pay`, { method: 'POST', json: { paidAt: `${paidAt}T12:00:00`, paidAmountCents: amount, paymentMethod: method || null } });
      onDone();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }
  return (
    <div className="space-y-4">
      <p className="text-sm">{entry.description}<br /><span className="text-muted">Valor: {formatCents(entry.amountCents)} · vencimento {formatDay(entry.dueDate)}</span></p>
      {error && <Notice tone="bad">{error}</Notice>}
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Data"><Input type="date" value={paidAt} onChange={(e) => setPaidAt(e.target.value)} /></Field>
        <Field label="Valor pago"><MoneyInput value={amount} onChange={setAmount} /></Field>
        <Field label="Forma">
          <Select value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
            {PAYMENT_METHODS.filter((m) => m !== 'TRADE_IN').map((m) => <option key={m} value={m}>{PAYMENT_METHOD_LABELS[m]}</option>)}
          </Select>
        </Field>
      </div>
      <div className="flex justify-end"><Button onClick={go} loading={busy}>Confirmar</Button></div>
    </div>
  );
}

function EntryForm({ categories, branches, onDone }: { categories: FinancialCategory[]; branches: { id: string; name: string }[]; onDone: () => void }) {
  const [type, setType] = useState<'PAYABLE' | 'RECEIVABLE'>('PAYABLE');
  const cats = categories.filter((c) => c.type === type && !['vehicle_sale', 'commission'].includes(c.key ?? ''));
  const [categoryId, setCategoryId] = useState('');
  const [f, setF] = useState({ description: '', counterparty: '', costCenter: '', dueDate: todayInput(), installments: '1', branchId: branches.length === 1 ? branches[0].id : '' });
  const [amount, setAmount] = useState<number | null>(null);
  const [paid, setPaid] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));
  const cat = categoryId || cats[0]?.id || '';

  async function go() {
    setBusy(true);
    setError(null);
    try {
      await api('/finance/entries', {
        method: 'POST',
        json: { type, categoryId: cat, description: f.description, counterparty: f.counterparty, costCenter: f.costCenter, amountCents: amount ?? 0, dueDate: f.dueDate, installments: Number(f.installments) || 1, branchId: f.branchId || null, paid },
      });
      onDone();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      {error && <Notice tone="bad">{error}</Notice>}
      <div className="inline-flex rounded-lg border border-border p-0.5 text-sm">
        <button onClick={() => { setType('PAYABLE'); setCategoryId(''); }} className={cn('rounded-md px-3 py-1.5', type === 'PAYABLE' ? 'bg-surface-2 font-medium' : 'text-muted')}>Despesa (a pagar)</button>
        <button onClick={() => { setType('RECEIVABLE'); setCategoryId(''); }} className={cn('rounded-md px-3 py-1.5', type === 'RECEIVABLE' ? 'bg-surface-2 font-medium' : 'text-muted')}>Receita (a receber)</button>
      </div>
      <Field label="Descrição"><Input value={f.description} onChange={set('description')} placeholder="Ex.: Aluguel do pátio" /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Categoria">
          <Select value={cat} onChange={(e) => setCategoryId(e.target.value)}>
            {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
        <Field label="Valor total"><MoneyInput value={amount} onChange={setAmount} /></Field>
        <Field label="1º vencimento"><Input type="date" value={f.dueDate} onChange={set('dueDate')} /></Field>
        <Field label="Parcelas (mensais)"><Input type="number" min={1} max={120} value={f.installments} onChange={set('installments')} /></Field>
        <Field label="Favorecido / pagador"><Input value={f.counterparty} onChange={set('counterparty')} /></Field>
        <Field label="Centro de custo"><Input value={f.costCenter} onChange={set('costCenter')} placeholder="Opcional" /></Field>
        {branches.length > 1 && (
          <Field label="Filial">
            <Select value={f.branchId} onChange={set('branchId')}>
              <option value="">Geral (empresa)</option>
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </Select>
          </Field>
        )}
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={paid} onChange={(e) => setPaid(e.target.checked)} /> {Number(f.installments) > 1 ? '1ª parcela já paga/recebida' : 'Já pago/recebido'}</label>
      <div className="flex justify-end"><Button onClick={go} loading={busy}>Lançar</Button></div>
    </div>
  );
}

interface CashFlowData {
  currentMonth: string;
  months: { month: string; receivedCents: number; paidCents: number; expectedInCents: number; expectedOutCents: number }[];
  overdueBeforePeriod: { receivableCents: number; payableCents: number };
}

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const monthLabel = (m: string) => `${MONTHS[Number(m.slice(5, 7)) - 1]}/${m.slice(2, 4)}`;

function CashFlow() {
  const { data, error } = useApi<CashFlowData>('/finance/cash-flow?months=6');
  if (error) return <Notice tone="bad">{error}</Notice>;
  if (!data) return <div className="grid place-items-center py-16"><Spinner /></div>;
  const rows = data.months.map((m) => {
    const future = m.month > data.currentMonth;
    const inC = m.receivedCents + m.expectedInCents;
    const outC = m.paidCents + m.expectedOutCents;
    return { ...m, future, inC, outC, net: inC - outC };
  });
  const max = Math.max(1, ...rows.flatMap((r) => [r.inC, r.outC]));
  let running = 0;
  return (
    <Card>
      <CardHeader title="Fluxo de caixa mensal" description="Realizado pela data do pagamento e previsto pelos vencimentos em aberto. Meses futuros mostram apenas o previsto." />
      <div className="flex gap-4 px-5 pt-4 text-xs text-muted">
        <span className="flex items-center gap-1.5"><span className="h-2 w-3 rounded-sm bg-brand" /> Entradas</span>
        <span className="flex items-center gap-1.5"><span className="h-2 w-3 rounded-sm bg-muted" /> Saídas</span>
        <span className="flex items-center gap-1.5"><span className="h-2 w-3 rounded-sm border border-dashed border-muted" /> Previsto</span>
      </div>
      <Table>
        <thead><tr><Th>Mês</Th><Th className="w-1/3" /><Th className="text-right">Entradas</Th><Th className="text-right">Saídas</Th><Th className="text-right">Resultado</Th><Th className="text-right">Acumulado</Th></tr></thead>
        <tbody>
          {rows.map((r) => {
            running += r.net;
            return (
              <tr key={r.month} className={r.month === data.currentMonth ? 'bg-brand-soft/40' : ''}>
                <Td className="font-medium whitespace-nowrap">{monthLabel(r.month)}{r.month === data.currentMonth && <span className="ml-1 text-xs text-muted">(atual)</span>}</Td>
                <Td>
                  <div className="space-y-1" title={`Entradas ${formatCents(r.inC)} · Saídas ${formatCents(r.outC)}`}>
                    <div className="flex h-2 gap-0.5">
                      {r.receivedCents > 0 && <div className="rounded-sm bg-brand" style={{ width: `${(r.receivedCents / max) * 100}%` }} />}
                      {r.expectedInCents > 0 && <div className="rounded-sm border border-dashed border-brand" style={{ width: `${(r.expectedInCents / max) * 100}%` }} />}
                    </div>
                    <div className="flex h-2 gap-0.5">
                      {r.paidCents > 0 && <div className="rounded-sm bg-muted" style={{ width: `${(r.paidCents / max) * 100}%` }} />}
                      {r.expectedOutCents > 0 && <div className="rounded-sm border border-dashed border-muted" style={{ width: `${(r.expectedOutCents / max) * 100}%` }} />}
                    </div>
                  </div>
                </Td>
                <Td className="tabular text-right whitespace-nowrap">{formatCents(r.inC)}{r.expectedInCents > 0 && !r.future && <span className="block text-xs text-muted">prev. {formatCents(r.expectedInCents)}</span>}</Td>
                <Td className="tabular text-right whitespace-nowrap">{formatCents(r.outC)}{r.expectedOutCents > 0 && !r.future && <span className="block text-xs text-muted">prev. {formatCents(r.expectedOutCents)}</span>}</Td>
                <Td className={cn('tabular text-right font-medium whitespace-nowrap', r.net < 0 && 'text-bad')}>{formatCents(r.net)}</Td>
                <Td className={cn('tabular text-right whitespace-nowrap', running < 0 && 'text-bad')}>{formatCents(running)}</Td>
              </tr>
            );
          })}
        </tbody>
      </Table>
      {(data.overdueBeforePeriod.receivableCents > 0 || data.overdueBeforePeriod.payableCents > 0) && (
        <div className="p-4"><Notice tone="warn">Há valores vencidos antes do período: a receber {formatCents(data.overdueBeforePeriod.receivableCents)}, a pagar {formatCents(data.overdueBeforePeriod.payableCents)}.</Notice></div>
      )}
    </Card>
  );
}

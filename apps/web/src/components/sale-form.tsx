'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ExternalLink, Plus, RefreshCw, Trash2, UserPlus } from 'lucide-react';
import { PAYMENT_METHODS, PAYMENT_METHOD_LABELS, formatCents, formatPlate, type PaymentMethod } from '@lojist/shared';
import { api, errorMessage } from '@/lib/api';
import { useApi, useDebounced, qs } from '@/lib/hooks';
import type { Customer, Paged, Sale, TradeInOption } from '@/lib/types';
import { Button, Card, CardHeader, Field, Input, Notice, Select, Spinner, Textarea } from './ui';
import { MoneyInput, ResultBadge, todayInput } from './domain';
import { Modal } from './modal';
import { CustomerForm } from './customer-form';
import { cn } from '@/lib/cn';

interface Options {
  vehicles: { id: string; brand: string; model: string; version: string | null; yearModel: number | null; plate: string | null; listPriceCents: number | null; status: string }[];
  tradeIns: TradeInOption[];
  sellers: { id: string; name: string }[];
}

interface PaymentRow {
  key: number;
  method: PaymentMethod;
  amountCents: number | null;
  dueDate: string;
  installments: number;
  received: boolean;
  institution: string;
  tradeInEvaluationId: string;
}

const IMMEDIATE: PaymentMethod[] = ['CASH', 'PIX', 'TRANSFER', 'DEBIT_CARD'];
const INSTALLABLE: PaymentMethod[] = ['CREDIT_CARD', 'BANK_SLIP', 'OTHER'];
let seq = 1;

function newRow(method: PaymentMethod = 'PIX', amountCents: number | null = null): PaymentRow {
  return { key: seq++, method, amountCents, dueDate: todayInput(method === 'FINANCING' ? 30 : 0), installments: 1, received: IMMEDIATE.includes(method), institution: '', tradeInEvaluationId: '' };
}

export function SaleForm({ existing, initialVehicleId, leadId }: { existing?: Sale; initialVehicleId?: string | null; leadId?: string | null }) {
  const router = useRouter();
  const opts = useApi<Options>('/sales/options');
  const lead = useApi<{ id: string; customer: Customer; assignedToId: string | null }>(leadId && !existing ? `/leads/${leadId}` : null);
  const [vehicleId, setVehicleId] = useState(existing?.vehicleId ?? initialVehicleId ?? '');
  const [price, setPrice] = useState<number | null>(existing?.priceCents ?? null);
  const [customer, setCustomer] = useState<Customer | null>(existing?.customer ?? null);
  const [sellerId, setSellerId] = useState(existing?.sellerId ?? '');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [rows, setRows] = useState<PaymentRow[]>(
    existing?.payments.map((p) => ({
      key: seq++, method: p.method, amountCents: p.amountCents, dueDate: p.dueDate?.slice(0, 10) ?? todayInput(),
      installments: p.installments, received: p.received, institution: p.institution ?? '', tradeInEvaluationId: p.tradeInEvaluationId ?? '',
    })) ?? [],
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [newCustomer, setNewCustomer] = useState(false);

  // Veículos/trocas: inclui os já usados na própria proposta em edição.
  const vehicles = useMemo(() => {
    const list = opts.data?.vehicles ?? [];
    if (existing && !list.find((v) => v.id === existing.vehicleId)) return [{ ...existing.vehicle, status: existing.vehicle.status as string }, ...list];
    return list;
  }, [opts.data, existing]);
  const tradeIns = useMemo(() => {
    const list = opts.data?.tradeIns ?? [];
    const own = existing?.tradeInEvaluations.filter((t) => !list.find((l) => l.id === t.id)) ?? [];
    return [...own, ...list];
  }, [opts.data, existing]);

  const vehicle = vehicles.find((v) => v.id === vehicleId);
  useEffect(() => {
    if (!existing && vehicle && price === null && vehicle.listPriceCents) setPrice(vehicle.listPriceCents);
  }, [vehicle, existing, price]);
  useEffect(() => {
    if (sellerId || !opts.data?.sellers.length) return;
    if (leadId && !existing && !lead.data) return; // aguarda o lead para usar o vendedor responsável
    const fromLead = lead.data?.assignedToId && opts.data.sellers.find((x) => x.id === lead.data!.assignedToId);
    setSellerId(fromLead ? fromLead.id : opts.data.sellers[0].id);
  }, [opts.data, sellerId, lead.data, leadId, existing]);
  useEffect(() => {
    if (lead.data && !customer) setCustomer(lead.data.customer as Customer);
  }, [lead.data, customer]);

  const paid = rows.reduce((a, r) => a + (r.amountCents ?? 0), 0);
  const remaining = (price ?? 0) - paid;

  function update(key: number, patch: Partial<PaymentRow>) {
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  function addRow(method: PaymentMethod) {
    // A troca usa o valor da avaliação (definido ao escolher o veículo); as demais sugerem o saldo restante.
    setRows((rs) => [...rs, newRow(method, method !== 'TRADE_IN' && remaining > 0 ? remaining : null)]);
  }

  async function save() {
    setSaving(true);
    setError(null);
    const payload = {
      vehicleId,
      leadId: existing ? undefined : leadId ?? null,
      customerId: customer?.id ?? null,
      sellerId: sellerId || null,
      priceCents: price ?? 0,
      notes,
      payments: rows.map((r) => ({
        method: r.method,
        amountCents: r.amountCents ?? 0,
        dueDate: r.method === 'TRADE_IN' ? null : r.dueDate,
        installments: INSTALLABLE.includes(r.method) || r.method === 'FINANCING' ? r.installments : 1,
        received: r.method === 'TRADE_IN' ? true : r.received,
        institution: r.institution || null,
        tradeInEvaluationId: r.method === 'TRADE_IN' ? r.tradeInEvaluationId || null : null,
      })),
    };
    try {
      const sale = existing
        ? await api<Sale>(`/sales/${existing.id}`, { method: 'PUT', json: payload })
        : await api<Sale>('/sales', { method: 'POST', json: payload });
      router.push(`/vendas/${sale.id}`);
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  }

  if (opts.loading && !opts.data) return <div className="grid place-items-center py-20"><Spinner /></div>;

  return (
    <div className="grid grid-cols-1 gap-6 pb-24 lg:grid-cols-[minmax(0,1fr)_340px] lg:pb-0">
      <div className="space-y-6">
        {lead.data && <Notice tone="brand">Proposta vinculada ao lead de {lead.data.customer.name}. Ao registrar, o lead vai para a etapa &ldquo;Proposta&rdquo;; ao concluir a venda, fica como ganho.</Notice>}
        <Card>
          <CardHeader title="Veículo e preço" />
          <div className="grid gap-4 p-5 sm:grid-cols-[1fr_200px]">
            <Field label="Veículo">
              <Select value={vehicleId} onChange={(e) => { setVehicleId(e.target.value); setPrice(null); }} disabled={!!existing}>
                <option value="">Selecione um veículo do estoque</option>
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.brand} {v.model} {v.yearModel ?? ''} {v.plate ? `· ${formatPlate(v.plate)}` : ''} {v.listPriceCents ? `· ${formatCents(v.listPriceCents)}` : ''}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Preço de venda" hint={vehicle?.listPriceCents ? `Anunciado: ${formatCents(vehicle.listPriceCents)}` : undefined}>
              <MoneyInput value={price} onChange={setPrice} />
            </Field>
          </div>
        </Card>

        <Card>
          <CardHeader title="Cliente e vendedor" />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <CustomerPicker value={customer} onChange={setCustomer} onCreate={() => setNewCustomer(true)} />
            <Field label="Vendedor (comissionado)">
              <Select value={sellerId} onChange={(e) => setSellerId(e.target.value)} disabled={(opts.data?.sellers.length ?? 0) <= 1}>
                {opts.data?.sellers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </Select>
            </Field>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Formas de pagamento"
            description="A soma precisa ser igual ao preço para concluir a venda."
            action={<Button size="sm" variant="ghost" onClick={() => opts.reload()} title="Atualizar trocas disponíveis"><RefreshCw className="size-3.5" /></Button>}
          />
          <div className="space-y-3 p-5">
            {rows.length === 0 && <p className="text-sm text-muted">Nenhuma forma de pagamento adicionada.</p>}
            {rows.map((r) => (
              <PaymentEditor key={r.key} row={r} tradeIns={tradeIns} usedTradeIns={rows.filter((x) => x.key !== r.key).map((x) => x.tradeInEvaluationId)} onChange={(p) => update(r.key, p)} onRemove={() => setRows((rs) => rs.filter((x) => x.key !== r.key))} />
            ))}
            <div className="flex flex-wrap gap-2 pt-1">
              {(['PIX', 'FINANCING', 'TRADE_IN', 'CREDIT_CARD', 'CASH', 'BANK_SLIP'] as PaymentMethod[]).map((m) => (
                <Button key={m} size="sm" variant="secondary" onClick={() => addRow(m)}><Plus className="size-3.5" /> {PAYMENT_METHOD_LABELS[m]}</Button>
              ))}
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader title="Observações" />
          <div className="p-5"><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Condições combinadas, acessórios, prazos de entrega…" /></div>
        </Card>
      </div>

      <div className="space-y-4 lg:sticky lg:top-8 lg:self-start">
        <Card>
          <CardHeader title="Resumo" />
          <dl className="divide-y divide-border px-5 py-2 text-sm">
            <div className="flex justify-between py-2.5"><dt className="text-muted">Preço de venda</dt><dd className="tabular font-semibold">{formatCents(price ?? 0)}</dd></div>
            {rows.map((r) => (
              <div key={r.key} className="flex justify-between py-2"><dt className="text-muted">{PAYMENT_METHOD_LABELS[r.method]}{r.installments > 1 ? ` (${r.installments}x)` : ''}</dt><dd className="tabular">{formatCents(r.amountCents ?? 0)}</dd></div>
            ))}
            <div className="flex justify-between py-2.5">
              <dt className="font-medium">{remaining === 0 ? 'Pagamento completo' : remaining > 0 ? 'Falta distribuir' : 'Excede o preço em'}</dt>
              <dd className={cn('tabular font-semibold', remaining === 0 ? 'text-ok' : 'text-bad')}>{formatCents(Math.abs(remaining))}</dd>
            </div>
          </dl>
        </Card>
        {error && <Notice tone="bad">{error}</Notice>}
        <div className="flex gap-2">
          <Button className="flex-1" onClick={save} loading={saving} disabled={!vehicleId || !price}>{existing ? 'Salvar proposta' : 'Registrar proposta'}</Button>
          <Button variant="secondary" onClick={() => router.back()}>Cancelar</Button>
        </div>
        <p className="text-xs text-muted">A proposta não altera o estoque. Ao concluir a venda, o veículo é baixado, os recebíveis e a comissão são gerados e a troca entra no estoque.</p>
      </div>

      <Modal open={newCustomer} onClose={() => setNewCustomer(false)} title="Novo cliente">
        {newCustomer && <CustomerForm onSaved={(c) => { setCustomer(c); setNewCustomer(false); }} />}
      </Modal>
    </div>
  );
}

function CustomerPicker({ value, onChange, onCreate }: { value: Customer | null; onChange: (c: Customer | null) => void; onCreate: () => void }) {
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const res = useApi<Paged<Customer>>(q.length >= 2 ? `/customers${qs({ search: q, pageSize: 8 })}` : null);
  if (value) {
    return (
      <Field label="Cliente">
        <div className="flex h-10 items-center justify-between rounded-lg border border-border bg-surface-2 px-3 text-sm">
          <span className="truncate font-medium">{value.name}</span>
          <button className="text-xs text-brand" onClick={() => onChange(null)}>Trocar</button>
        </div>
      </Field>
    );
  }
  return (
    <Field label="Cliente">
      <div className="relative">
        <div className="flex gap-2">
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar por nome, telefone ou CPF" />
          <Button variant="secondary" onClick={onCreate} title="Cadastrar cliente"><UserPlus className="size-4" /></Button>
        </div>
        {q.length >= 2 && res.data && (
          <ul className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-border bg-surface shadow-lg">
            {res.data.items.length === 0 && <li className="px-3 py-2 text-sm text-muted">Nenhum cliente. Use o botão ao lado para cadastrar.</li>}
            {res.data.items.map((c) => (
              <li key={c.id}>
                <button className="w-full px-3 py-2 text-left text-sm hover:bg-surface-2" onClick={() => { onChange(c); setSearch(''); }}>
                  {c.name} <span className="text-muted">{c.phone ?? ''}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Field>
  );
}

function PaymentEditor({ row: r, tradeIns, usedTradeIns, onChange, onRemove }: { row: PaymentRow; tradeIns: TradeInOption[]; usedTradeIns: string[]; onChange: (p: Partial<PaymentRow>) => void; onRemove: () => void }) {
  const tradeIn = tradeIns.find((t) => t.id === r.tradeInEvaluationId);
  return (
    <div className="rounded-lg border border-border p-3">
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-2 sm:grid-cols-[180px_1fr_auto] sm:gap-3">
        <Select value={r.method} onChange={(e) => { const m = e.target.value as PaymentMethod; onChange({ method: m, received: IMMEDIATE.includes(m), installments: 1, dueDate: todayInput(m === 'FINANCING' ? 30 : 0) }); }}>
          {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{PAYMENT_METHOD_LABELS[m]}</option>)}
        </Select>
        <MoneyInput value={r.amountCents} onChange={(c) => onChange({ amountCents: c })} />
        <Button variant="ghost" onClick={onRemove} aria-label="Remover forma de pagamento"><Trash2 className="size-4" /></Button>
      </div>

      {r.method === 'TRADE_IN' ? (
        <div className="mt-3 space-y-2">
          <Select value={r.tradeInEvaluationId} onChange={(e) => {
            const t = tradeIns.find((x) => x.id === e.target.value);
            onChange({ tradeInEvaluationId: e.target.value, amountCents: t?.negotiatedPriceCents ?? t?.askingPriceCents ?? r.amountCents });
          }}>
            <option value="">Selecione a avaliação do veículo de troca</option>
            {tradeIns.filter((t) => !usedTradeIns.includes(t.id)).map((t) => (
              <option key={t.id} value={t.id}>
                {[t.brand, t.model, t.yearModel].filter(Boolean).join(' ')} {t.plate ? `· ${formatPlate(t.plate)}` : ''} · FIPE {formatCents(t.fipeValueCents)}
              </option>
            ))}
          </Select>
          {tradeIn && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
              <ResultBadge result={tradeIn.result} /> FIPE {formatCents(tradeIn.fipeValueCents)} · avaliado por {formatCents(tradeIn.negotiatedPriceCents ?? tradeIn.askingPriceCents)}
            </div>
          )}
          <Link href="/avaliacoes/nova" target="_blank" className="inline-flex items-center gap-1 text-xs text-brand hover:underline">
            Avaliar veículo de troca (placa/FIPE/política) <ExternalLink className="size-3" />
          </Link>
          <p className="text-xs text-muted">O valor da troca é abatido do preço. Ao concluir, o veículo entra no estoque como &ldquo;Em preparação&rdquo;.</p>
        </div>
      ) : (
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <Field label={r.method === 'FINANCING' ? 'Previsão de pagamento do banco' : r.installments > 1 ? '1º vencimento' : 'Vencimento'}>
            <Input type="date" value={r.dueDate} onChange={(e) => onChange({ dueDate: e.target.value })} />
          </Field>
          {(INSTALLABLE.includes(r.method)) && (
            <Field label="Parcelas"><Input type="number" min={1} max={120} value={r.installments} onChange={(e) => onChange({ installments: Math.max(1, Number(e.target.value) || 1) })} /></Field>
          )}
          {r.method === 'FINANCING' && <Field label="Banco / financeira"><Input value={r.institution} onChange={(e) => onChange({ institution: e.target.value })} /></Field>}
          <label className="flex items-end gap-2 pb-2.5 text-sm"><input type="checkbox" checked={r.received} onChange={(e) => onChange({ received: e.target.checked })} /> {r.installments > 1 ? '1ª parcela já recebida' : 'Já recebido'}</label>
        </div>
      )}
    </div>
  );
}

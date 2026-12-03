'use client';

import Link from 'next/link';
import { use, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRightLeft, Camera, ClipboardCheck, Handshake, Pencil, Plus, Trash2 } from 'lucide-react';
import { FUEL_LABELS, PERMISSIONS, TRANSMISSION_LABELS, VEHICLE_STATUS_LABELS, formatCents, formatPlate, type FuelType, type Transmission, type VehicleStatus } from '@lojist/shared';
import { api, apiBlobUrl, errorMessage } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { useAuth } from '@/lib/auth';
import type { Vehicle } from '@/lib/types';
import { Button, Card, CardHeader, Field, Input, Notice, PageHeader, Select, Spinner } from '@/components/ui';
import { EntryStatusBadge, MoneyInput, ResultBadge, StatusBadge, formatDate, formatDay, todayInput } from '@/components/domain';
import { Modal } from '@/components/modal';
import { VehicleForm } from '@/components/vehicle-form';

function Item({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 text-sm">{value || '—'}</dd>
    </div>
  );
}

function eventText(e: { type: string; data: any }, branchName: (id: string) => string) {
  switch (e.type) {
    case 'created':
      if (e.data?.source === 'trade_in') return `Entrada no estoque como troca na venda nº ${e.data.saleNumber}`;
      return e.data?.source === 'evaluation' ? `Entrada no estoque a partir de avaliação${e.data.outsidePolicy ? ' (exceção à política autorizada)' : ''}` : 'Veículo cadastrado';
    case 'status_change':
      return `Status: ${e.data.from ? `${VEHICLE_STATUS_LABELS[e.data.from as VehicleStatus]} → ` : ''}${VEHICLE_STATUS_LABELS[e.data.to as VehicleStatus]}${e.data.saleNumber ? ` (venda nº ${e.data.saleNumber})` : ''}${e.data.reason ? ` — ${e.data.reason}` : ''}`;
    case 'price_change':
      return `Preço anunciado: ${formatCents(e.data.from)} → ${formatCents(e.data.to)}`;
    case 'expense':
      return `Despesa lançada: ${e.data.description} (${formatCents(e.data.amountCents)})`;
    case 'transfer':
      return `Transferido de ${branchName(e.data.from)} para ${branchName(e.data.to)}${e.data.reason ? ` — ${e.data.reason}` : ''}`;
    default:
      return e.type;
  }
}

export default function VehicleDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: v, error, reload } = useApi<Vehicle>(`/vehicles/${id}`);
  const { can, session } = useAuth();
  const [editing, setEditing] = useState(false);

  if (error) return <Notice tone="bad">{error}</Notice>;
  if (!v) return <div className="grid place-items-center py-20"><Spinner /></div>;

  const branchName = (bid: string) => session?.branches.find((b) => b.id === bid)?.name ?? 'outra filial';
  const seeCosts = can(PERMISSIONS.INVENTORY_VIEW_COSTS);

  if (editing) {
    return (
      <>
        <PageHeader title={`Editar ${v.brand} ${v.model}`} />
        <VehicleForm existing={v} onSaved={() => { setEditing(false); reload(); }} onCancel={() => setEditing(false)} />
      </>
    );
  }

  return (
    <>
      <Link href="/estoque" className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-fg"><ArrowLeft className="size-4" /> Estoque</Link>
      <PageHeader
        title={`${v.brand} ${v.model}${v.yearModel ? ` ${v.yearModel}` : ''}`}
        description={
          <span className="flex flex-wrap items-center gap-2">
            {v.plate && <span className="rounded border border-border px-1.5 font-mono text-xs">{formatPlate(v.plate)}</span>}
            <StatusBadge status={v.status} />
            <span>{v.branch?.name} · entrada em {formatDate(v.entryDate)}</span>
          </span>
        }
        actions={
          <>
            {can(PERMISSIONS.INVENTORY_MANAGE) && <Button variant="secondary" onClick={() => setEditing(true)}><Pencil className="size-4" /> Editar</Button>}
            {can(PERMISSIONS.SALES_CREATE) && !['SOLD', 'WRITTEN_OFF'].includes(v.status) && <Link href={`/vendas/nova?vehicleId=${v.id}`}><Button><Handshake className="size-4" /> Vender</Button></Link>}
            {v.sale && <Link href={`/vendas/${v.sale.id}`}><Button variant="secondary">Venda #{v.sale.number}</Button></Link>}
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <Photos vehicle={v} canManage={can(PERMISSIONS.INVENTORY_MANAGE)} onChange={reload} />
          <Card>
            <CardHeader title="Dados do veículo" />
            <dl className="grid gap-4 p-5 sm:grid-cols-3">
              <Item label="Versão" value={v.version} />
              <Item label="Ano fabricação / modelo" value={[v.yearManufacture, v.yearModel].filter(Boolean).join(' / ')} />
              <Item label="Quilometragem" value={v.mileage != null ? `${v.mileage.toLocaleString('pt-BR')} km` : null} />
              <Item label="Cor" value={v.color} />
              <Item label="Combustível" value={v.fuel ? FUEL_LABELS[v.fuel as FuelType] : null} />
              <Item label="Câmbio" value={v.transmission ? TRANSMISSION_LABELS[v.transmission as Transmission] : null} />
              <Item label="Motorização" value={v.engine} />
              <Item label="Chassi" value={v.vin && <span className="font-mono">{v.vin}</span>} />
              <Item label="Renavam" value={v.renavam && <span className="font-mono">{v.renavam}</span>} />
            </dl>
            {v.notes && <div className="border-t border-border px-5 py-4 text-sm"><p className="text-xs text-muted">Observações</p><p className="mt-1 whitespace-pre-wrap">{v.notes}</p></div>}
          </Card>
          <Card>
            <CardHeader title="Histórico" />
            <ol className="space-y-4 p-5">
              {v.events?.map((e) => (
                <li key={e.id} className="flex gap-3 text-sm">
                  <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand" />
                  <div>
                    <p>{eventText(e, branchName)}</p>
                    <p className="text-xs text-muted">{e.userName} · {formatDate(e.createdAt, true)}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        <div className="space-y-4 lg:sticky lg:top-8 lg:self-start">
          <Card>
            <CardHeader title="Valores" />
            <dl className="divide-y divide-border px-5 py-2">
              <div className="flex justify-between py-2.5 text-sm"><dt className="text-muted">Preço anunciado</dt><dd className="tabular font-semibold">{formatCents(v.listPriceCents)}</dd></div>
              <div className="flex justify-between py-2.5 text-sm"><dt className="text-muted">FIPE de referência</dt><dd className="tabular">{formatCents(v.fipeValueCents)}</dd></div>
              {v.fipeReferenceMonth && <div className="flex justify-between py-2.5 text-sm"><dt className="text-muted">Referência FIPE</dt><dd>{v.fipeReferenceMonth}{v.fipeCode && <span className="ml-1 font-mono text-xs text-muted">{v.fipeCode}</span>}</dd></div>}
              {seeCosts && <div className="flex justify-between py-2.5 text-sm"><dt className="text-muted">Valor de aquisição</dt><dd className="tabular">{formatCents(v.acquisitionCents)}</dd></div>}
              {v.costs && (
                <>
                  <div className="flex justify-between py-2.5 text-sm"><dt className="text-muted">Despesas lançadas</dt><dd className="tabular">{formatCents(v.costs.expensesCents)}</dd></div>
                  <div className="flex justify-between py-2.5 text-sm"><dt className="font-medium">Custo total</dt><dd className="tabular font-semibold">{formatCents(v.costs.totalCostCents)}</dd></div>
                  {v.costs.expectedMarginCents !== null && (
                    <div className="flex justify-between py-2.5 text-sm"><dt className="text-muted">Margem esperada</dt><dd className={`tabular font-medium ${v.costs.expectedMarginCents >= 0 ? 'text-ok' : 'text-bad'}`}>{formatCents(v.costs.expectedMarginCents)}</dd></div>
                  )}
                </>
              )}
            </dl>
          </Card>
          {v.costs && <ExpensesCard vehicle={v} canAdd={can(PERMISSIONS.INVENTORY_MANAGE)} onChange={reload} />}
          {v.evaluation && (
            <Card className="p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="flex items-center gap-2 text-sm font-medium"><ClipboardCheck className="size-4 text-muted" /> Avaliação de compra</p>
                  <p className="mt-1 text-xs text-muted">{v.evaluation.userName} · {formatDate(v.evaluation.createdAt)} · política v{v.evaluation.policyVersion ?? '—'}</p>
                </div>
                <ResultBadge result={v.evaluation.result as any} />
              </div>
              <Link href={`/avaliacoes/${v.evaluation.id}`} className="mt-3 inline-block text-sm text-brand hover:underline">Ver avaliação</Link>
            </Card>
          )}
          {can(PERMISSIONS.INVENTORY_TRANSFER) && session && session.branches.length > 1 && v.status !== 'SOLD' && v.status !== 'WRITTEN_OFF' && (
            <TransferCard vehicle={v} onDone={reload} />
          )}
        </div>
      </div>
    </>
  );
}

function TransferCard({ vehicle, onDone }: { vehicle: Vehicle; onDone: () => void }) {
  const { session } = useAuth();
  const options = session?.branches.filter((b) => b.id !== vehicle.branchId) ?? [];
  const [to, setTo] = useState(options[0]?.id ?? '');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function transfer() {
    setBusy(true);
    setError(null);
    try {
      await api(`/vehicles/${vehicle.id}/transfer`, { method: 'POST', json: { toBranchId: to, reason } });
      setReason('');
      onDone();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card>
      <CardHeader title="Transferir entre filiais" />
      <div className="space-y-3 p-5">
        {error && <Notice tone="bad">{error}</Notice>}
        <Field label="Destino">
          <Select value={to} onChange={(e) => setTo(e.target.value)}>
            {options.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </Select>
        </Field>
        <Field label="Motivo (opcional)"><Input value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
        <Button variant="secondary" className="w-full" onClick={transfer} loading={busy} disabled={!to}><ArrowRightLeft className="size-4" /> Transferir</Button>
      </div>
    </Card>
  );
}

function PhotoImg({ vehicleId, photoId }: { vehicleId: string; photoId: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let u: string | null = null;
    apiBlobUrl(`/vehicles/${vehicleId}/photos/${photoId}`).then((x) => { u = x; setUrl(x); }).catch(() => undefined);
    return () => { if (u) URL.revokeObjectURL(u); };
  }, [vehicleId, photoId]);
  return url ? <img src={url} alt="Foto do veículo" className="h-full w-full object-cover" /> : <Spinner />;
}

function Photos({ vehicle, canManage, onChange }: { vehicle: Vehicle; canManage: boolean; onChange: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const photos = vehicle.photos ?? [];

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    setError(null);
    try {
      for (const file of Array.from(files)) {
        const body = new FormData();
        body.append('file', file);
        await api(`/vehicles/${vehicle.id}/photos`, { method: 'POST', body });
      }
      onChange();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  }

  async function remove(photoId: string) {
    if (!confirm('Remover esta foto?')) return;
    try {
      await api(`/vehicles/${vehicle.id}/photos/${photoId}`, { method: 'DELETE' });
      onChange();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <Card>
      <CardHeader
        title="Fotos"
        description={`${photos.length} foto(s)`}
        action={canManage && (
          <>
            <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" multiple className="hidden" onChange={(e) => upload(e.target.files)} />
            <Button size="sm" variant="secondary" onClick={() => input.current?.click()} loading={busy}><Camera className="size-4" /> Adicionar</Button>
          </>
        )}
      />
      {error && <div className="px-5 pt-4"><Notice tone="bad">{error}</Notice></div>}
      {photos.length === 0 ? (
        <p className="p-5 text-sm text-muted">Nenhuma foto cadastrada.{canManage && ' No celular, o botão Adicionar abre a câmera.'}</p>
      ) : (
        <div className="grid grid-cols-2 gap-3 p-5 sm:grid-cols-3">
          {photos.map((p) => (
            <div key={p.id} className="group relative grid aspect-[4/3] place-items-center overflow-hidden rounded-lg bg-surface-2">
              <PhotoImg vehicleId={vehicle.id} photoId={p.id} />
              {canManage && (
                <button onClick={() => remove(p.id)} className="absolute top-2 right-2 rounded-md bg-black/60 p-1.5 text-white opacity-0 transition group-hover:opacity-100 focus:opacity-100" aria-label="Remover foto">
                  <Trash2 className="size-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

function ExpensesCard({ vehicle, canAdd, onChange }: { vehicle: Vehicle; canAdd: boolean; onChange: () => void }) {
  const [open, setOpen] = useState(false);
  const expenses = vehicle.costs?.expenses ?? [];
  return (
    <Card>
      <CardHeader
        title="Despesas do veículo"
        description="Preparação, documentação, peças — entram no custo e no lucro da venda."
        action={canAdd && <Button size="sm" variant="secondary" onClick={() => setOpen(true)}><Plus className="size-3.5" /> Lançar</Button>}
      />
      {expenses.length === 0 ? (
        <p className="p-5 text-sm text-muted">Nenhuma despesa lançada.</p>
      ) : (
        <ul className="divide-y divide-border">
          {expenses.map((e) => (
            <li key={e.id} className="flex items-center justify-between gap-2 px-5 py-2.5 text-sm">
              <div className="min-w-0">
                <p className="truncate">{e.description.split(' — ')[0]}</p>
                <p className="text-xs text-muted">{formatDay(e.dueDate)}{e.counterparty && ` · ${e.counterparty}`}</p>
              </div>
              <div className="flex items-center gap-2"><span className="tabular">{formatCents(e.amountCents)}</span><EntryStatusBadge status={e.status} /></div>
            </li>
          ))}
        </ul>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title="Lançar despesa do veículo">
        {open && <ExpenseForm vehicleId={vehicle.id} onDone={() => { setOpen(false); onChange(); }} />}
      </Modal>
    </Card>
  );
}

function ExpenseForm({ vehicleId, onDone }: { vehicleId: string; onDone: () => void }) {
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState<number | null>(null);
  const [dueDate, setDueDate] = useState(todayInput());
  const [counterparty, setCounterparty] = useState('');
  const [paid, setPaid] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function go() {
    setBusy(true);
    setError(null);
    try {
      await api(`/vehicles/${vehicleId}/expenses`, { method: 'POST', json: { description, amountCents: amount ?? 0, dueDate, counterparty, paid } });
      onDone();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }
  return (
    <div className="space-y-4">
      {error && <Notice tone="bad">{error}</Notice>}
      <div className="flex flex-wrap gap-2">
        {['Lavagem', 'Polimento', 'Funilaria e pintura', 'Mecânica', 'Pneus', 'Revisão', 'Documentação'].map((t) => (
          <button key={t} type="button" onClick={() => setDescription(t)} className="rounded-full border border-border px-3 py-1 text-xs hover:bg-surface-2">{t}</button>
        ))}
      </div>
      <Field label="Descrição"><Input value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Valor"><MoneyInput value={amount} onChange={setAmount} /></Field>
        <Field label="Vencimento"><Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} /></Field>
      </div>
      <Field label="Fornecedor / oficina"><Input value={counterparty} onChange={(e) => setCounterparty(e.target.value)} /></Field>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={paid} onChange={(e) => setPaid(e.target.checked)} /> Já pago</label>
      <div className="flex justify-end"><Button onClick={go} loading={busy}>Lançar despesa</Button></div>
    </div>
  );
}

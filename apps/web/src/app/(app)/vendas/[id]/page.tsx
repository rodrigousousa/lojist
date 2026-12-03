'use client';

import Link from 'next/link';
import { use, useState } from 'react';
import { ArrowLeft, CheckCircle2, Pencil, XCircle } from 'lucide-react';
import { COMMISSION_STATUS_LABELS, COMMISSION_TYPE_LABELS, PAYMENT_METHOD_LABELS, PERMISSIONS, formatBps, formatCents, formatPlate } from '@lojist/shared';
import { api, errorMessage } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { useAuth } from '@/lib/auth';
import type { Sale } from '@/lib/types';
import { Badge, Button, Card, CardHeader, Field, Notice, PageHeader, Spinner, Textarea } from '@/components/ui';
import { Modal } from '@/components/modal';
import { EntryStatusBadge, SaleStatusBadge, formatDate, formatDay, formatDocument, formatPhone } from '@/components/domain';

export default function SaleDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: s, error, reload } = useApi<Sale>(`/sales/${id}`);
  const { can } = useAuth();
  const [completing, setCompleting] = useState(false);
  const [canceling, setCanceling] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'bad' | 'warn'; text: string } | null>(null);

  if (error) return <Notice tone="bad">{error}</Notice>;
  if (!s) return <div className="grid place-items-center py-20"><Spinner /></div>;

  const total = s.payments.reduce((a, p) => a + p.amountCents, 0);
  const balanced = total === s.priceCents;
  const canComplete = s.status === 'PROPOSAL' && can(PERMISSIONS.SALES_COMPLETE);
  const canCancel = s.status === 'PROPOSAL' || (s.status === 'COMPLETED' && can(PERMISSIONS.SALES_CANCEL));

  return (
    <>
      <Link href="/vendas" className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-fg"><ArrowLeft className="size-4" /> Vendas</Link>
      <PageHeader
        title={`Venda #${s.number}`}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <SaleStatusBadge status={s.status} />
            {s.lead && <Link href={`/crm/${s.lead.id}`} className="text-brand hover:underline">Lead no CRM</Link>}
            <span>{s.sellerName} · {s.branch.name} · {s.completedAt ? `concluída em ${formatDate(s.completedAt, true)}` : `criada em ${formatDate(s.createdAt, true)}`}</span>
          </span>
        }
        actions={
          <>
            {s.status === 'PROPOSAL' && <Link href={`/vendas/${s.id}/editar`}><Button variant="secondary"><Pencil className="size-4" /> Editar</Button></Link>}
            {canCancel && <Button variant="secondary" onClick={() => setCanceling(true)}><XCircle className="size-4" /> Cancelar</Button>}
            {canComplete && <Button onClick={() => setCompleting(true)}><CheckCircle2 className="size-4" /> Concluir venda</Button>}
          </>
        }
      />
      {msg && <div className="mb-6"><Notice tone={msg.tone}>{msg.text}</Notice></div>}
      {s.status === 'CANCELED' && <div className="mb-6"><Notice tone="neutral" title="Venda cancelada">{s.cancelReason} · {formatDate(s.canceledAt, true)}</Notice></div>}
      {s.status === 'PROPOSAL' && !can(PERMISSIONS.SALES_COMPLETE) && <div className="mb-6"><Notice tone="brand">Proposta registrada. A conclusão da venda é feita pela gerência.</Notice></div>}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <Card>
            <CardHeader title="Veículo" action={<Link href={`/estoque/${s.vehicle.id}`} className="text-sm text-brand hover:underline">Abrir no estoque</Link>} />
            <div className="p-5">
              <p className="font-medium">{s.vehicle.brand} {s.vehicle.model} {s.vehicle.yearModel} {s.vehicle.version && <span className="text-muted">· {s.vehicle.version}</span>}</p>
              <p className="mt-1 text-sm text-muted">{s.vehicle.plate && <span className="font-mono">{formatPlate(s.vehicle.plate)}</span>} · anunciado por {formatCents(s.vehicle.listPriceCents)} · FIPE {formatCents(s.vehicle.fipeValueCents)}</p>
            </div>
          </Card>

          <Card>
            <CardHeader title="Cliente" />
            <div className="p-5 text-sm">
              {s.customer ? (
                <>
                  <p className="font-medium">{s.customer.name}</p>
                  <p className="mt-1 text-muted">{formatPhone(s.customer.phone)} · {formatDocument(s.customer.document)} {s.customer.email && `· ${s.customer.email}`}</p>
                </>
              ) : (
                <Notice tone="warn">Informe o cliente para concluir a venda.</Notice>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title="Formas de pagamento" />
            <ul className="divide-y divide-border">
              {s.payments.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
                  <div>
                    <p className="font-medium">{PAYMENT_METHOD_LABELS[p.method]}{p.installments > 1 && ` · ${p.installments}x`}{p.institution && ` · ${p.institution}`}</p>
                    <p className="text-xs text-muted">
                      {p.method === 'TRADE_IN'
                        ? p.tradeInVehicle
                          ? <>Entrou no estoque: <Link className="text-brand" href={`/estoque/${p.tradeInVehicle.id}`}>{p.tradeInVehicle.brand} {p.tradeInVehicle.model} {p.tradeInVehicle.plate && formatPlate(p.tradeInVehicle.plate)}</Link></>
                          : (() => { const t = s.tradeInEvaluations.find((x) => x.id === p.tradeInEvaluationId); return t ? `${t.brand} ${t.model} ${t.plate ? formatPlate(t.plate) : ''} — entra no estoque ao concluir` : 'Avaliação de troca'; })()
                        : `${p.received ? 'Recebido no ato' : 'A receber'}${p.dueDate ? ` · vencimento ${formatDay(p.dueDate)}` : ''}`}
                    </p>
                  </div>
                  <span className="tabular font-medium">{formatCents(p.amountCents)}</span>
                </li>
              ))}
            </ul>
            {!balanced && s.status === 'PROPOSAL' && <div className="px-5 pb-4"><Notice tone="warn">Pagamentos somam {formatCents(total)}; faltam {formatCents(s.priceCents - total)} para o preço de venda.</Notice></div>}
          </Card>

          {s.financialEntries.length > 0 && (
            <Card>
              <CardHeader title="Lançamentos financeiros" action={<Link href="/financeiro" className="text-sm text-brand hover:underline">Financeiro</Link>} />
              <ul className="divide-y divide-border">
                {s.financialEntries.map((e) => (
                  <li key={e.id} className="flex items-center justify-between gap-2 px-5 py-3 text-sm">
                    <div>
                      <p>{e.description}</p>
                      <p className="text-xs text-muted">{e.type === 'RECEIVABLE' ? 'A receber' : 'A pagar'} · vencimento {formatDay(e.dueDate)}</p>
                    </div>
                    <div className="flex items-center gap-3"><span className="tabular">{formatCents(e.amountCents)}</span><EntryStatusBadge status={e.status} /></div>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {s.notes && <Card className="p-5 text-sm"><p className="text-xs text-muted">Observações</p><p className="mt-1 whitespace-pre-wrap">{s.notes}</p></Card>}
        </div>

        <div className="space-y-4 lg:sticky lg:top-8 lg:self-start">
          <Card>
            <CardHeader title="Valores" />
            <dl className="divide-y divide-border px-5 py-2 text-sm">
              <div className="flex justify-between py-2.5"><dt className="text-muted">Preço de venda</dt><dd className="tabular font-semibold">{formatCents(s.priceCents)}</dd></div>
              {s.grossProfitCents !== null && (
                <>
                  <div className="flex justify-between py-2.5"><dt className="text-muted">Aquisição</dt><dd className="tabular">{formatCents(s.acquisitionCents)}</dd></div>
                  <div className="flex justify-between py-2.5"><dt className="text-muted">Despesas do veículo</dt><dd className="tabular">{formatCents(s.expensesCents)}</dd></div>
                  <div className="flex justify-between py-2.5"><dt className="font-medium">Lucro bruto</dt><dd className={`tabular font-semibold ${s.grossProfitCents >= 0 ? 'text-ok' : 'text-bad'}`}>{formatCents(s.grossProfitCents)}</dd></div>
                </>
              )}
            </dl>
          </Card>
          {s.commissions.map((c) => (
            <Card key={c.id} className="p-5 text-sm">
              <div className="flex items-start justify-between">
                <p className="font-medium">Comissão · {c.userName}</p>
                <Badge tone={c.status === 'PAID' ? 'ok' : c.status === 'PENDING' ? 'warn' : 'neutral'}>{COMMISSION_STATUS_LABELS[c.status]}</Badge>
              </div>
              <p className="tabular mt-2 text-xl font-semibold">{formatCents(c.amountCents)}</p>
              <p className="mt-1 text-xs text-muted">
                {COMMISSION_TYPE_LABELS[c.type as keyof typeof COMMISSION_TYPE_LABELS]}
                {c.type !== 'FIXED' && ` · ${formatBps(c.valueBps)} de ${formatCents(c.baseCents)}`}
              </p>
            </Card>
          ))}
        </div>
      </div>

      <Modal open={completing} onClose={() => setCompleting(false)} title={`Concluir venda #${s.number}`}>
        <CompleteDialog sale={s} balanced={balanced} onDone={(text) => { setCompleting(false); setMsg({ tone: 'ok', text }); reload(); }} />
      </Modal>
      <Modal open={canceling} onClose={() => setCanceling(false)} title={s.status === 'PROPOSAL' ? 'Cancelar proposta' : `Cancelar venda #${s.number}`}>
        <CancelDialog sale={s} onDone={(paidEntries) => {
          setCanceling(false);
          setMsg(paidEntries > 0
            ? { tone: 'warn', text: `Venda cancelada. Existem ${paidEntries} lançamento(s) já pagos/recebidos: faça o estorno no financeiro.` }
            : { tone: 'ok', text: 'Cancelamento registrado.' });
          reload();
        }} />
      </Modal>
    </>
  );
}

function CompleteDialog({ sale, balanced, onDone }: { sale: Sale; balanced: boolean; onDone: (msg: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const tradeIns = sale.payments.filter((p) => p.method === 'TRADE_IN').length;
  async function go() {
    setBusy(true);
    setError(null);
    try {
      await api(`/sales/${sale.id}/complete`, { method: 'POST' });
      onDone('Venda concluída. Veículo baixado do estoque, recebíveis e comissão gerados.');
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }
  return (
    <div className="space-y-4 text-sm">
      {!sale.customer && <Notice tone="bad">Informe o cliente antes de concluir.</Notice>}
      {!balanced && <Notice tone="bad">A soma dos pagamentos precisa ser igual ao preço de venda.</Notice>}
      <p>Ao concluir:</p>
      <ul className="list-disc space-y-1 pl-5 text-muted">
        <li>o veículo passa para <strong>Vendido</strong>;</li>
        <li>as formas de pagamento viram <strong>contas a receber</strong> (as recebidas no ato já ficam baixadas);</li>
        {tradeIns > 0 && <li>{tradeIns === 1 ? 'o veículo de troca entra' : 'os veículos de troca entram'} no estoque como <strong>Em preparação</strong>;</li>}
        <li>a <strong>comissão</strong> de {sale.sellerName} é calculada pela regra da loja;</li>
        <li>outras propostas deste veículo são encerradas.</li>
      </ul>
      {error && <Notice tone="bad">{error}</Notice>}
      <div className="flex justify-end"><Button onClick={go} loading={busy} disabled={!sale.customer || !balanced}>Confirmar conclusão</Button></div>
    </div>
  );
}

function CancelDialog({ sale, onDone }: { sale: Sale; onDone: (paidEntries: number) => void }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function go() {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ paidEntries: number }>(`/sales/${sale.id}/cancel`, { method: 'POST', json: { reason } });
      onDone(r.paidEntries);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }
  return (
    <div className="space-y-4 text-sm">
      {sale.status === 'COMPLETED' && (
        <Notice tone="warn">O veículo volta a ficar disponível, os recebíveis e a comissão em aberto são cancelados e os veículos de troca são baixados. Valores já recebidos ou pagos precisam ser estornados no financeiro.</Notice>
      )}
      <Field label="Motivo"><Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ex.: financiamento não aprovado" /></Field>
      {error && <Notice tone="bad">{error}</Notice>}
      <div className="flex justify-end"><Button variant="danger" onClick={go} loading={busy} disabled={reason.trim().length < 3}>Confirmar cancelamento</Button></div>
    </div>
  );
}

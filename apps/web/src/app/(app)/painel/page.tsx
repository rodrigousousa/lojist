'use client';

import Link from 'next/link';
import { CheckCircle2, CircleDashed, Plus, XCircle } from 'lucide-react';
import { PERMISSIONS, VEHICLE_STATUSES, VEHICLE_STATUS_LABELS, formatCents, formatPlate, type VehicleStatus } from '@lojist/shared';
import { useApi } from '@/lib/hooks';
import { useAuth } from '@/lib/auth';
import { Button, Card, CardHeader, EmptyState, Notice, PageHeader, Spinner, Stat } from '@/components/ui';
import { ResultBadge, formatDate, vehicleTitle } from '@/components/domain';

interface Summary {
  sales: {
    scope: 'all' | 'own';
    thisMonth: { count: number; revenueCents: number; grossProfitCents: number | null };
    months: { month: string; count: number; revenueCents: number; grossProfitCents: number | null }[];
    ranking: { sellerId: string; sellerName: string; count: number; revenueCents: number }[];
  };
  crm: null | import('@/lib/types').CrmMetrics;
  finance: null | { receivableOpen: { amountCents: number; count: number }; receivableOverdue: { amountCents: number; count: number }; payableOpen: { amountCents: number; count: number }; payableOverdue: { amountCents: number; count: number } };
  inventory: {
    inStock: number; available: number; byStatus: Partial<Record<VehicleStatus, number>>;
    listValueCents: number; fipeValueCents: number; acquisitionValueCents: number | null; soldThisMonth: number;
  };
  evaluations: {
    total: number; thisMonth: number; withinPolicy: number; outsidePolicy: number; pending: number;
    recent: { id: string; plate: string | null; brand: string | null; model: string | null; result: 'WITHIN_POLICY' | 'OUTSIDE_POLICY' | 'PENDING'; createdAt: string; userName: string; fipeValueCents: number | null; askingPriceCents: number | null; negotiatedPriceCents: number | null }[];
  };
}

/** Barra proporcional dos resultados: cor de status sempre com ícone e rótulo. */
function ResultsBar({ e }: { e: Summary['evaluations'] }) {
  const parts = [
    { key: 'ok', label: 'Dentro da política', value: e.withinPolicy, cls: 'bg-ok', icon: CheckCircle2, text: 'text-ok' },
    { key: 'bad', label: 'Fora da política', value: e.outsidePolicy, cls: 'bg-bad', icon: XCircle, text: 'text-bad' },
    { key: 'warn', label: 'Aguardando avaliação', value: e.pending, cls: 'bg-warn', icon: CircleDashed, text: 'text-warn' },
  ];
  if (e.total === 0) return <p className="text-sm text-muted">Nenhuma avaliação realizada ainda.</p>;
  return (
    <div>
      <div className="flex h-3 gap-0.5 overflow-hidden rounded" role="img" aria-label={parts.map((p) => `${p.label}: ${p.value}`).join(', ')}>
        {parts.filter((p) => p.value > 0).map((p) => (
          <div key={p.key} className={`${p.cls} first:rounded-l last:rounded-r`} style={{ width: `${(p.value / e.total) * 100}%` }} title={`${p.label}: ${p.value} (${Math.round((p.value / e.total) * 100)}%)`} />
        ))}
      </div>
      <ul className="mt-5 space-y-3">
        {parts.map((p) => (
          <li key={p.key} className="flex items-center gap-2 text-sm">
            <p.icon className={`size-4 ${p.text}`} />
            <span className="text-muted">{p.label}</span>
            <span className="tabular ml-auto font-semibold">{p.value}</span>
            <span className="tabular w-12 text-right text-xs text-muted">{Math.round((p.value / e.total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function StockByStatus({ byStatus }: { byStatus: Summary['inventory']['byStatus'] }) {
  const rows = VEHICLE_STATUSES.filter((s) => s !== 'WRITTEN_OFF').map((s) => ({ s, n: byStatus[s] ?? 0 }));
  const max = Math.max(1, ...rows.map((r) => r.n));
  return (
    <ul className="space-y-3">
      {rows.map(({ s, n }) => (
        <li key={s} className="grid grid-cols-[140px_1fr_32px] items-center gap-3 text-sm" title={`${VEHICLE_STATUS_LABELS[s]}: ${n}`}>
          <span className="truncate text-muted">{VEHICLE_STATUS_LABELS[s]}</span>
          <div className="h-2 rounded bg-surface-2">
            {n > 0 && <div className="h-2 rounded bg-brand" style={{ width: `${(n / max) * 100}%` }} />}
          </div>
          <span className="tabular text-right font-medium">{n}</span>
        </li>
      ))}
    </ul>
  );
}

export default function DashboardPage() {
  const { session, can } = useAuth();
  const { data, error } = useApi<Summary>(can(PERMISSIONS.DASHBOARD_VIEW) ? '/dashboard/summary' : null);
  const first = session?.user.name.split(' ')[0];

  if (!can(PERMISSIONS.DASHBOARD_VIEW)) {
    return <PageHeader title={`Olá, ${first}`} description="Use o menu para acessar os módulos liberados para você." />;
  }

  return (
    <>
      <PageHeader
        title={`Olá, ${first}`}
        description="Resumo da operação da loja."
        actions={can(PERMISSIONS.EVALUATIONS_CREATE) && <Link href="/avaliacoes/nova"><Button><Plus className="size-4" /> Nova avaliação</Button></Link>}
      />
      {error && <Notice tone="bad">{error}</Notice>}
      {!data ? (
        <div className="grid place-items-center py-20"><Spinner /></div>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label={data.sales.scope === 'own' ? 'Minhas vendas no mês' : 'Vendas no mês'} value={data.sales.thisMonth.count} hint={formatCents(data.sales.thisMonth.revenueCents)} />
            {data.sales.thisMonth.grossProfitCents !== null ? (
              <Stat label="Lucro bruto no mês" value={formatCents(data.sales.thisMonth.grossProfitCents)} tone={data.sales.thisMonth.grossProfitCents < 0 ? 'bad' : undefined} hint="Preço − aquisição − despesas" />
            ) : (
              <Stat label="Avaliações no mês" value={data.evaluations.thisMonth} hint={`${data.evaluations.total} no total`} />
            )}
            <Stat label="Veículos em estoque" value={data.inventory.inStock} hint={`${data.inventory.available} disponíveis · ${formatCents(data.inventory.listValueCents)} anunciados`} />
            {data.finance ? (
              <Stat label="A receber / a pagar" value={<span className="text-lg">{formatCents(data.finance.receivableOpen.amountCents)} <span className="text-muted">/</span> {formatCents(data.finance.payableOpen.amountCents)}</span>} tone={data.finance.receivableOverdue.count + data.finance.payableOverdue.count > 0 ? 'warn' : undefined} hint={data.finance.receivableOverdue.count + data.finance.payableOverdue.count > 0 ? `${data.finance.receivableOverdue.count + data.finance.payableOverdue.count} conta(s) vencida(s)` : 'Nenhuma conta vencida'} />
            ) : (
              <Stat label="Avaliações no mês" value={data.evaluations.thisMonth} hint={`${data.evaluations.total} no total`} />
            )}
          </div>

          <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <Card>
              <CardHeader title={data.sales.scope === 'own' ? 'Minhas vendas por mês' : 'Faturamento com vendas por mês'} description="Vendas concluídas nos últimos 6 meses." />
              <div className="p-5"><SalesBars months={data.sales.months} /></div>
            </Card>
            {data.sales.scope === 'all' && (
              <Card>
                <CardHeader title="Vendedores no mês" />
                {data.sales.ranking.length === 0 ? <p className="p-5 text-sm text-muted">Nenhuma venda concluída no mês.</p> : (
                  <ol className="divide-y divide-border">
                    {data.sales.ranking.map((r, i) => (
                      <li key={r.sellerId} className="flex items-center gap-3 px-5 py-2.5 text-sm">
                        <span className="w-5 text-muted">{i + 1}º</span>
                        <span className="flex-1 truncate font-medium">{r.sellerName}</span>
                        <span className="text-muted">{r.count} venda(s)</span>
                        <span className="tabular w-28 text-right">{formatCents(r.revenueCents)}</span>
                      </li>
                    ))}
                  </ol>
                )}
              </Card>
            )}
          </div>

          {data.crm && <CrmCard crm={data.crm} />}

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader title="Resultado das avaliações" description="Todas as avaliações registradas, por situação em relação à política de compra." />
              <div className="p-5"><ResultsBar e={data.evaluations} /></div>
            </Card>
            <Card>
              <CardHeader title="Estoque por status" />
              <div className="p-5"><StockByStatus byStatus={data.inventory.byStatus} /></div>
            </Card>
          </div>

          <Card>
            <CardHeader title="Avaliações recentes" action={<Link href="/avaliacoes" className="text-sm text-brand hover:underline">Ver todas</Link>} />
            {data.evaluations.recent.length === 0 ? (
              <EmptyState title="Nenhuma avaliação ainda" description="Comece avaliando um veículo que a loja pretende comprar." />
            ) : (
              <ul className="divide-y divide-border">
                {data.evaluations.recent.map((e) => (
                  <li key={e.id}>
                    <Link href={`/avaliacoes/${e.id}`} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 hover:bg-surface-2/60">
                      <div>
                        <p className="text-sm font-medium">{vehicleTitle(e)}</p>
                        <p className="text-xs text-muted">{e.plate ? <span className="font-mono">{formatPlate(e.plate)}</span> : 'Sem placa'} · {e.userName} · {formatDate(e.createdAt, true)}</p>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="tabular text-sm text-muted">{formatCents(e.negotiatedPriceCents ?? e.askingPriceCents)} / FIPE {formatCents(e.fipeValueCents)}</span>
                        <ResultBadge result={e.result} />
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <p className="text-xs text-muted">Indicadores de vendas, leads e financeiro serão exibidos aqui conforme os módulos forem liberados.</p>
        </div>
      )}
    </>
  );
}

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/** Barras verticais de faturamento mensal (série única: sem legenda, o título nomeia). */
function SalesBars({ months }: { months: Summary['sales']['months'] }) {
  const max = Math.max(1, ...months.map((m) => m.revenueCents));
  return (
    <div>
      <div className="flex h-44 items-end gap-3 border-b border-border">
        {months.map((m) => (
          <div key={m.month} className="group relative flex h-full flex-1 flex-col justify-end">
            <div className="pointer-events-none absolute -top-1 left-1/2 z-10 hidden -translate-x-1/2 -translate-y-full rounded-md border border-border bg-surface px-2 py-1 text-xs whitespace-nowrap shadow group-hover:block">
              {m.count} venda(s) · {formatCents(m.revenueCents)}{m.grossProfitCents !== null && <> · lucro {formatCents(m.grossProfitCents)}</>}
            </div>
            {m.revenueCents > 0 && <div className="rounded-t bg-brand" style={{ height: `${(m.revenueCents / max) * 100}%` }} />}
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-3">
        {months.map((m) => (
          <div key={m.month} className="flex-1 text-center text-xs text-muted">
            {MONTHS[Number(m.month.slice(5, 7)) - 1]}
            <span className="tabular block text-fg">{m.count}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function CrmCard({ crm }: { crm: import('@/lib/types').CrmMetrics }) {
  const stages = ['NEW', 'IN_SERVICE', 'VISIT_SCHEDULED', 'PROPOSAL', 'NEGOTIATION'] as const;
  const labels = { NEW: 'Novo lead', IN_SERVICE: 'Em atendimento', VISIT_SCHEDULED: 'Visita agendada', PROPOSAL: 'Proposta', NEGOTIATION: 'Negociação' };
  const max = Math.max(1, ...stages.map((s) => crm.openByStage[s] ?? 0));
  const sourceLabels: Record<string, string> = { WALK_IN: 'Visita à loja', PHONE: 'Telefone', WHATSAPP: 'WhatsApp', INSTAGRAM: 'Instagram', FACEBOOK: 'Facebook', WEBSITE: 'Site', MARKETPLACE: 'Portal de anúncios', REFERRAL: 'Indicação', RETURNING: 'Cliente da loja', OTHER: 'Outro' };
  return (
    <Card>
      <CardHeader title="Funil de vendas (CRM)" description="Oportunidades em aberto por etapa e desempenho do mês." action={<Link href="/crm" className="text-sm text-brand hover:underline">Abrir funil</Link>} />
      <div className="grid gap-6 p-5 lg:grid-cols-[1fr_1fr_1fr]">
        <ul className="space-y-2.5 lg:col-span-2">
          {stages.map((s) => {
            const n = crm.openByStage[s] ?? 0;
            return (
              <li key={s} className="grid grid-cols-[130px_1fr_32px] items-center gap-3 text-sm" title={`${labels[s]}: ${n}`}>
                <span className="truncate text-muted">{labels[s]}</span>
                <div className="h-2 rounded bg-surface-2">{n > 0 && <div className="h-2 rounded bg-brand" style={{ width: `${(n / max) * 100}%` }} />}</div>
                <span className="tabular text-right font-medium">{n}</span>
              </li>
            );
          })}
        </ul>
        <dl className="grid grid-cols-2 gap-4 text-sm lg:grid-cols-1">
          <div><dt className="text-xs text-muted">Leads no mês</dt><dd className="tabular text-xl font-semibold">{crm.createdThisMonth}</dd></div>
          <div><dt className="text-xs text-muted">Conversão no mês</dt><dd className="tabular text-xl font-semibold">{crm.conversionBps != null ? `${(crm.conversionBps / 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%` : '—'}</dd><p className="text-xs text-muted">{crm.wonThisMonth} ganho(s) · {crm.lostThisMonth} perdido(s)</p></div>
          {crm.bySource[0] && <div className="col-span-2 lg:col-span-1"><dt className="text-xs text-muted">Principal origem</dt><dd className="font-medium">{sourceLabels[crm.bySource[0].source]} <span className="text-muted">({crm.bySource[0].count})</span></dd></div>}
        </dl>
      </div>
    </Card>
  );
}

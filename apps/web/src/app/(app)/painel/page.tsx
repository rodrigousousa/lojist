'use client';

import Link from 'next/link';
import { CheckCircle2, CircleDashed, Plus, XCircle } from 'lucide-react';
import { PERMISSIONS, VEHICLE_STATUSES, VEHICLE_STATUS_LABELS, formatCents, formatPlate, type VehicleStatus } from '@lojist/shared';
import { useApi } from '@/lib/hooks';
import { useAuth } from '@/lib/auth';
import { Button, Card, CardHeader, EmptyState, Notice, PageHeader, Spinner, Stat } from '@/components/ui';
import { ResultBadge, formatDate, vehicleTitle } from '@/components/domain';

interface Summary {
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
            <Stat label="Veículos em estoque" value={data.inventory.inStock} hint={`${data.inventory.available} disponíveis para venda`} />
            <Stat label="Valor anunciado do estoque" value={formatCents(data.inventory.listValueCents)} hint={data.inventory.acquisitionValueCents !== null ? `Custo de aquisição: ${formatCents(data.inventory.acquisitionValueCents)}` : 'Soma dos preços anunciados'} />
            <Stat label="Vendidos no mês" value={data.inventory.soldThisMonth} hint="Veículos marcados como vendidos" />
            <Stat label="Avaliações no mês" value={data.evaluations.thisMonth} hint={`${data.evaluations.total} no total`} />
          </div>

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

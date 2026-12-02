'use client';

import { CheckCircle2, CircleDashed, XCircle } from 'lucide-react';
import { formatBps, formatCents, type EvaluationOutcome, type PolicyRule, type PriceAnalysis } from '@lojist/shared';
import { cn } from '@/lib/cn';
import { Card } from './ui';
import { policyLabel } from './domain';

const CONFIG = {
  WITHIN_POLICY: { label: 'Dentro da política', text: 'O preço atende ao desconto mínimo exigido.', icon: CheckCircle2, cls: 'bg-ok-soft text-ok border-ok/25' },
  OUTSIDE_POLICY: { label: 'Fora da política', text: 'O preço não atende ao desconto mínimo exigido.', icon: XCircle, cls: 'bg-bad-soft text-bad border-bad/25' },
  PENDING: { label: 'Aguardando avaliação', text: 'Informações incompletas.', icon: CircleDashed, cls: 'bg-warn-soft text-warn border-warn/25' },
} as const;

function Row({ label, value, strong, tone }: { label: string; value: string; strong?: boolean; tone?: 'ok' | 'bad' }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className={cn('tabular text-right text-sm', strong && 'text-base font-semibold', tone === 'ok' && 'text-ok', tone === 'bad' && 'text-bad')}>{value}</dd>
    </div>
  );
}

function PriceBlock({ title, a, decisive }: { title: string; a: PriceAnalysis; decisive: boolean }) {
  const ok = a.result === 'WITHIN_POLICY';
  return (
    <div className={cn('rounded-lg border p-3', decisive ? 'border-border bg-surface-2' : 'border-dashed border-border')}>
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-muted">{title}{decisive && ' · define o resultado'}</p>
        {ok ? <CheckCircle2 className="size-4 text-ok" /> : <XCircle className="size-4 text-bad" />}
      </div>
      <dl className="mt-1 divide-y divide-border">
        <Row label="Preço" value={formatCents(a.priceCents)} strong />
        <Row label="Diferença para a FIPE" value={`${formatCents(a.discountCents)} (${formatBps(a.discountBps)})`} tone={a.discountCents >= 0 ? undefined : 'bad'} />
        <Row label="Falta negociar" value={a.remainingToNegotiateCents > 0 ? formatCents(a.remainingToNegotiateCents) : 'Nada'} tone={a.remainingToNegotiateCents > 0 ? 'bad' : 'ok'} />
      </dl>
    </div>
  );
}

export function EvaluationResultPanel({
  outcome,
  fipeValueCents,
  policy,
  policyLoading,
}: {
  outcome: EvaluationOutcome;
  fipeValueCents: number | null;
  policy: (PolicyRule & { version?: number | null }) | null;
  policyLoading?: boolean;
}) {
  const c = CONFIG[outcome.result];
  const Icon = c.icon;
  return (
    <Card className="overflow-hidden">
      <div className={cn('flex items-center gap-3 border-b px-5 py-4', c.cls)} aria-live="polite">
        <Icon className="size-7 shrink-0" />
        <div>
          <p className="text-base font-semibold">{c.label}</p>
          <p className="text-xs opacity-80">{c.text}</p>
        </div>
      </div>
      <div className="space-y-4 p-5">
        <dl className="divide-y divide-border">
          <Row label="Valor FIPE" value={formatCents(fipeValueCents)} strong />
          <Row label="Política da loja" value={policyLoading ? '…' : `${policyLabel(policy)}${policy?.version ? ` · v${policy.version}` : ''}`} />
          <Row label="Preço máximo permitido" value={formatCents(outcome.maxPurchasePriceCents)} strong />
        </dl>
        {outcome.negotiated && <PriceBlock title="Valor negociado" a={outcome.negotiated} decisive={outcome.decisivePrice === 'NEGOTIATED'} />}
        {outcome.asking && <PriceBlock title="Preço pedido" a={outcome.asking} decisive={outcome.decisivePrice === 'ASKING'} />}
        {outcome.pendingReasons.length > 0 && (
          <ul className="space-y-1 text-sm text-muted">
            {outcome.pendingReasons.map((r) => <li key={r}>• {r}</li>)}
          </ul>
        )}
      </div>
    </Card>
  );
}

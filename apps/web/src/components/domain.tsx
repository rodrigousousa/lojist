'use client';

import { CheckCircle2, CircleDashed, XCircle } from 'lucide-react';
import { EVALUATION_RESULT_LABELS, VEHICLE_STATUS_LABELS, formatBps, formatCents, type VehicleStatus } from '@lojist/shared';
import { Badge, Button, Input } from './ui';
import { cn } from '@/lib/cn';

type Result = keyof typeof EVALUATION_RESULT_LABELS;

export function ResultBadge({ result }: { result: Result }) {
  const tone = result === 'WITHIN_POLICY' ? 'ok' : result === 'OUTSIDE_POLICY' ? 'bad' : 'warn';
  const Icon = result === 'WITHIN_POLICY' ? CheckCircle2 : result === 'OUTSIDE_POLICY' ? XCircle : CircleDashed;
  return (
    <Badge tone={tone}>
      <Icon className="size-3.5" />
      {EVALUATION_RESULT_LABELS[result]}
    </Badge>
  );
}

const STATUS_TONE: Record<VehicleStatus, 'neutral' | 'brand' | 'ok' | 'bad' | 'warn'> = {
  NEGOTIATING: 'warn',
  AWAITING_DOCUMENTS: 'warn',
  PREPARING: 'brand',
  AVAILABLE: 'ok',
  RESERVED: 'brand',
  SOLD: 'neutral',
  WRITTEN_OFF: 'neutral',
};

export function StatusBadge({ status }: { status: VehicleStatus }) {
  return <Badge tone={STATUS_TONE[status]}>{VEHICLE_STATUS_LABELS[status]}</Badge>;
}

export function SourceBadge({ source }: { source: 'PROVIDER' | 'MANUAL' | null | undefined }) {
  if (!source) return null;
  return source === 'PROVIDER' ? <Badge tone="brand">Consulta automática</Badge> : <Badge>Informado manualmente</Badge>;
}

export function policyLabel(p: { marginType: 'FIXED' | 'PERCENT' | null; minDiscountCents?: number | null; minDiscountBps?: number | null } | null | undefined) {
  if (!p?.marginType) return 'Sem política';
  return p.marginType === 'FIXED' ? `${formatCents(p.minDiscountCents ?? 0)} abaixo da FIPE` : `${formatBps(p.minDiscountBps ?? 0)} abaixo da FIPE`;
}

/**
 * Campo de moeda em reais. O usuário digita apenas números e o valor é
 * formatado automaticamente; o estado é sempre em centavos.
 */
export function MoneyInput({ value, onChange, className, ...props }: { value: number | null | undefined; onChange: (cents: number | null) => void; className?: string; placeholder?: string; disabled?: boolean; id?: string; autoFocus?: boolean }) {
  return (
    <Input
      inputMode="numeric"
      className={cn('tabular', className)}
      value={value === null || value === undefined ? '' : formatCents(value)}
      onChange={(e) => {
        const digits = e.target.value.replace(/\D/g, '').slice(0, 11);
        onChange(digits ? Number(digits) : null);
      }}
      placeholder={props.placeholder ?? 'R$ 0,00'}
      {...props}
    />
  );
}

export function Pagination({ page, pageSize, total, onPage }: { page: number; pageSize: number; total: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (total <= pageSize) return <div className="px-4 py-3 text-xs text-muted">{total} registro(s)</div>;
  return (
    <div className="flex items-center justify-between px-4 py-3 text-xs text-muted">
      <span>
        {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} de {total}
      </span>
      <div className="flex gap-2">
        <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => onPage(page - 1)}>Anterior</Button>
        <Button size="sm" variant="secondary" disabled={page >= pages} onClick={() => onPage(page + 1)}>Próxima</Button>
      </div>
    </div>
  );
}

export function formatDate(iso: string | Date | null | undefined, withTime = false) {
  if (!iso) return '—';
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  return d.toLocaleString('pt-BR', withTime ? { dateStyle: 'short', timeStyle: 'short' } : { dateStyle: 'short' });
}

export function vehicleTitle(v: { brand?: string | null; model?: string | null; version?: string | null }) {
  return [v.brand, v.model].filter(Boolean).join(' ') || 'Veículo não identificado';
}

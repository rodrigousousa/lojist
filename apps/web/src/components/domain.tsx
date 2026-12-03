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

/** Data de hoje no formato do campo <input type="date"> (horário local). */
export function todayInput(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Datas "somente dia" vindas da API (meia-noite UTC) exibidas sem deslocar o fuso. */
export function formatDay(iso: string | null | undefined) {
  if (!iso) return '—';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

export function formatDocument(doc: string | null | undefined) {
  if (!doc) return '—';
  if (doc.length === 11) return doc.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
  if (doc.length === 14) return doc.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
  return doc;
}

export function formatPhone(p: string | null | undefined) {
  if (!p) return '—';
  if (p.length === 11) return p.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3');
  if (p.length === 10) return p.replace(/(\d{2})(\d{4})(\d{4})/, '($1) $2-$3');
  return p;
}

export function SaleStatusBadge({ status }: { status: 'PROPOSAL' | 'COMPLETED' | 'CANCELED' }) {
  const tone = status === 'COMPLETED' ? 'ok' : status === 'PROPOSAL' ? 'brand' : 'neutral';
  const label = status === 'COMPLETED' ? 'Concluída' : status === 'PROPOSAL' ? 'Proposta' : 'Cancelada';
  return <Badge tone={tone}>{label}</Badge>;
}

export function EntryStatusBadge({ status, overdue }: { status: 'OPEN' | 'PAID' | 'CANCELED'; overdue?: boolean }) {
  if (status === 'PAID') return <Badge tone="ok">Pago</Badge>;
  if (status === 'CANCELED') return <Badge>Cancelado</Badge>;
  return overdue ? <Badge tone="bad">Vencido</Badge> : <Badge tone="warn">Em aberto</Badge>;
}

const STAGE_TONES = { NEW: 'neutral', IN_SERVICE: 'brand', VISIT_SCHEDULED: 'brand', PROPOSAL: 'warn', NEGOTIATION: 'warn', WON: 'ok', LOST: 'bad' } as const;
export function LeadStageBadge({ stage }: { stage: keyof typeof STAGE_TONES }) {
  const labels = { NEW: 'Novo lead', IN_SERVICE: 'Em atendimento', VISIT_SCHEDULED: 'Visita agendada', PROPOSAL: 'Proposta', NEGOTIATION: 'Negociação', WON: 'Venda concluída', LOST: 'Perdida' };
  return <Badge tone={STAGE_TONES[stage]}>{labels[stage]}</Badge>;
}

/** Link de WhatsApp a partir do telefone salvo (somente dígitos, DDD incluso). */
export function whatsappUrl(phone: string | null | undefined, text?: string) {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, '');
  const full = digits.length <= 11 ? `55${digits}` : digits;
  return `https://wa.me/${full}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}

/** "há 3 dias", "em 2 h" — tempo relativo curto em pt-BR. */
export function relativeTime(iso: string | null | undefined) {
  if (!iso) return '—';
  const diff = new Date(iso).getTime() - Date.now();
  const abs = Math.abs(diff);
  const rtf = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' });
  if (abs < 3_600_000) return rtf.format(Math.round(diff / 60_000), 'minute');
  if (abs < 86_400_000) return rtf.format(Math.round(diff / 3_600_000), 'hour');
  return rtf.format(Math.round(diff / 86_400_000), 'day');
}

/** Valor para <input type="datetime-local"> no horário local. */
export function dateTimeInput(offsetHours = 0) {
  const d = new Date(Date.now() + offsetHours * 3_600_000);
  d.setMinutes(0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

'use client';

import Link from 'next/link';
import { use, useState } from 'react';
import { ArrowLeft, CalendarClock, Car, Check, FileText, Handshake, Mail, MessageCircle, Phone, RotateCcw, StickyNote, XCircle } from 'lucide-react';
import {
  INTERACTION_TYPE_LABELS,
  LEAD_SOURCES,
  LEAD_SOURCE_LABELS,
  LEAD_STAGE_LABELS,
  OPEN_LEAD_STAGES,
  PERMISSIONS,
  formatCents,
  formatPlate,
  type InteractionType,
  type LeadSource,
  type LeadStage,
} from '@lojist/shared';
import { api, errorMessage } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { useAuth } from '@/lib/auth';
import type { Lead, LeadInteraction } from '@/lib/types';
import { Badge, Button, Card, CardHeader, Field, Input, Notice, PageHeader, Select, Spinner, Textarea } from '@/components/ui';
import { Modal } from '@/components/modal';
import { LostDialog } from '@/components/lead-lost-dialog';
import { LeadStageBadge, MoneyInput, SaleStatusBadge, dateTimeInput, formatDate, formatPhone, relativeTime, whatsappUrl } from '@/components/domain';
import { cn } from '@/lib/cn';

const ICONS: Record<InteractionType, typeof Phone> = {
  NOTE: StickyNote, CALL: Phone, WHATSAPP: MessageCircle, EMAIL: Mail, VISIT: CalendarClock, TASK: CalendarClock, STAGE_CHANGE: Handshake, SYSTEM: FileText,
};

export default function LeadDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: lead, error, reload } = useApi<Lead>(`/leads/${id}`);
  const { can } = useAuth();
  const [losing, setLosing] = useState(false);
  const [editing, setEditing] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  if (error) return <Notice tone="bad">{error}</Notice>;
  if (!lead) return <div className="grid place-items-center py-20"><Spinner /></div>;

  const open = OPEN_LEAD_STAGES.includes(lead.stage);
  const wa = whatsappUrl(lead.customer.phone, `Olá ${lead.customer.name.split(' ')[0]}, tudo bem?`);
  const pending = lead.interactions?.filter((i) => i.scheduledAt && !i.done) ?? [];
  const openSale = lead.sales?.find((s) => s.status !== 'CANCELED');

  async function move(stage: LeadStage) {
    setMsg(null);
    try {
      await api(`/leads/${lead!.id}/stage`, { method: 'POST', json: { stage } });
      reload();
    } catch (err) {
      setMsg(errorMessage(err));
    }
  }

  return (
    <>
      <Link href="/crm" className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-fg"><ArrowLeft className="size-4" /> Funil</Link>
      <PageHeader
        title={lead.customer.name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <LeadStageBadge stage={lead.stage} />
            <span>{LEAD_SOURCE_LABELS[lead.source]} · {lead.assignedToName ?? 'Sem responsável'} · criado {relativeTime(lead.createdAt)}</span>
          </span>
        }
        actions={
          <>
            {lead.customer.phone && <a href={`tel:${lead.customer.phone}`}><Button variant="secondary"><Phone className="size-4" /> Ligar</Button></a>}
            {wa && <a href={wa} target="_blank" rel="noopener noreferrer"><Button variant="secondary"><MessageCircle className="size-4" /> WhatsApp</Button></a>}
            {open && can(PERMISSIONS.SALES_CREATE) && !openSale && (
              <Link href={`/vendas/nova?leadId=${lead.id}${lead.vehicleId ? `&vehicleId=${lead.vehicleId}` : ''}`}><Button><Handshake className="size-4" /> Gerar proposta</Button></Link>
            )}
          </>
        }
      />
      {msg && <div className="mb-4"><Notice tone="warn">{msg}</Notice></div>}

      {/* Etapas */}
      <Card className="mb-6 overflow-x-auto">
        <ol className="flex min-w-max">
          {(['NEW', 'IN_SERVICE', 'VISIT_SCHEDULED', 'PROPOSAL', 'NEGOTIATION', 'WON'] as LeadStage[]).map((s, i, arr) => {
            const idx = arr.indexOf(lead.stage);
            const reached = lead.stage !== 'LOST' && i <= idx;
            const clickable = open && s !== 'WON' && s !== lead.stage;
            return (
              <li key={s} className="flex-1">
                <button
                  disabled={!clickable}
                  onClick={() => move(s)}
                  className={cn(
                    'flex w-full items-center gap-2 border-b-2 px-4 py-3 text-left text-sm whitespace-nowrap transition',
                    reached ? 'border-brand font-medium text-fg' : 'border-transparent text-muted',
                    s === lead.stage && 'bg-brand-soft/60',
                    clickable && 'hover:bg-surface-2',
                  )}
                  title={clickable ? `Mover para ${LEAD_STAGE_LABELS[s]}` : undefined}
                >
                  <span className={cn('grid size-5 place-items-center rounded-full text-[10px]', reached ? 'bg-brand text-brand-fg' : 'bg-surface-2')}>{reached ? <Check className="size-3" /> : i + 1}</span>
                  {LEAD_STAGE_LABELS[s]}
                </button>
              </li>
            );
          })}
        </ol>
      </Card>
      {lead.stage === 'LOST' && (
        <div className="mb-6">
          <Notice tone="bad" title="Oportunidade perdida" action={<Button size="sm" variant="secondary" onClick={() => move('IN_SERVICE')}><RotateCcw className="size-3.5" /> Reabrir</Button>}>
            {lead.lostReason}
          </Notice>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          {open && <InteractionComposer lead={lead} onDone={reload} />}
          <Card>
            <CardHeader title="Histórico" />
            <ol className="space-y-4 p-5">
              {lead.interactions?.map((i) => <TimelineItem key={i.id} i={i} leadId={lead.id} onChange={reload} />)}
            </ol>
          </Card>
        </div>

        <div className="space-y-4 lg:sticky lg:top-8 lg:self-start">
          {pending.length > 0 && (
            <Card>
              <CardHeader title="Próximos compromissos" />
              <ul className="divide-y divide-border">
                {pending.map((i) => (
                  <li key={i.id} className="flex items-center justify-between gap-2 px-5 py-2.5 text-sm">
                    <div>
                      <p className="font-medium">{i.type === 'VISIT' ? 'Visita' : 'Retorno'}</p>
                      <p className={cn('text-xs', new Date(i.scheduledAt!) < new Date() ? 'text-bad' : 'text-muted')}>{formatDate(i.scheduledAt, true)} · {relativeTime(i.scheduledAt)}</p>
                    </div>
                    <DoneButton leadId={lead.id} i={i} onChange={reload} />
                  </li>
                ))}
              </ul>
            </Card>
          )}
          <Card>
            <CardHeader title="Oportunidade" action={open && <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>Editar</Button>} />
            <dl className="space-y-3 p-5 text-sm">
              <div><dt className="text-xs text-muted">Telefone</dt><dd>{formatPhone(lead.customer.phone)}</dd></div>
              {lead.customer.email && <div><dt className="text-xs text-muted">E-mail</dt><dd>{lead.customer.email}</dd></div>}
              <div>
                <dt className="text-xs text-muted">Veículo de interesse</dt>
                <dd>{lead.vehicle ? <Link href={`/estoque/${lead.vehicle.id}`} className="inline-flex items-center gap-1 text-brand"><Car className="size-3.5" /> {lead.vehicle.brand} {lead.vehicle.model} {lead.vehicle.yearModel} {lead.vehicle.plate && formatPlate(lead.vehicle.plate)}</Link> : '—'}</dd>
              </div>
              {lead.interest && <div><dt className="text-xs text-muted">Procura</dt><dd>{lead.interest}</dd></div>}
              <div><dt className="text-xs text-muted">Orçamento</dt><dd className="tabular">{formatCents(lead.budgetCents)}</dd></div>
              <div><dt className="text-xs text-muted">Troca</dt><dd>{lead.hasTradeIn ? <Badge tone="brand">Tem veículo para troca</Badge> : 'Não'}</dd></div>
              <div><dt className="text-xs text-muted">Último contato</dt><dd>{lead.lastInteractionAt ? relativeTime(lead.lastInteractionAt) : 'Nenhum registrado'}</dd></div>
            </dl>
          </Card>
          {lead.sales && lead.sales.length > 0 && (
            <Card>
              <CardHeader title="Propostas e vendas" />
              <ul className="divide-y divide-border">
                {lead.sales.map((s) => (
                  <li key={s.id}>
                    <Link href={`/vendas/${s.id}`} className="flex items-center justify-between px-5 py-2.5 text-sm hover:bg-surface-2/60">
                      <span>#{s.number} · <span className="tabular">{formatCents(s.priceCents)}</span></span>
                      <SaleStatusBadge status={s.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {open && (
            <Button variant="ghost" className="w-full text-bad" onClick={() => setLosing(true)}><XCircle className="size-4" /> Marcar como perdida</Button>
          )}
        </div>
      </div>

      <Modal open={losing} onClose={() => setLosing(false)} title="Marcar oportunidade como perdida">
        {losing && <LostDialog leadId={lead.id} onDone={() => { setLosing(false); reload(); }} />}
      </Modal>
      <Modal open={editing} onClose={() => setEditing(false)} title="Editar oportunidade">
        {editing && <EditLead lead={lead} onDone={() => { setEditing(false); reload(); }} />}
      </Modal>
    </>
  );
}

function InteractionComposer({ lead, onDone }: { lead: Lead; onDone: () => void }) {
  const [type, setType] = useState<'CALL' | 'WHATSAPP' | 'NOTE' | 'EMAIL' | 'VISIT' | 'TASK'>('CALL');
  const [content, setContent] = useState('');
  const [when, setWhen] = useState(dateTimeInput(24));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scheduled = type === 'VISIT' || type === 'TASK';
  const tabs: { t: typeof type; label: string; icon: typeof Phone }[] = [
    { t: 'CALL', label: 'Ligação', icon: Phone },
    { t: 'WHATSAPP', label: 'WhatsApp', icon: MessageCircle },
    { t: 'NOTE', label: 'Anotação', icon: StickyNote },
    { t: 'VISIT', label: 'Agendar visita', icon: CalendarClock },
    { t: 'TASK', label: 'Agendar retorno', icon: CalendarClock },
  ];

  async function go() {
    setBusy(true);
    setError(null);
    try {
      await api(`/leads/${lead.id}/interactions`, { method: 'POST', json: { type, content: content || null, scheduledAt: scheduled ? new Date(when).toISOString() : null } });
      setContent('');
      onDone();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <div className="flex gap-1 overflow-x-auto border-b border-border p-2">
        {tabs.map(({ t, label, icon: Icon }) => (
          <button key={t} onClick={() => setType(t)} className={cn('inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm', type === t ? 'bg-brand-soft font-medium text-brand' : 'text-muted hover:bg-surface-2')}>
            <Icon className="size-4" /> {label}
          </button>
        ))}
      </div>
      <div className="space-y-3 p-4">
        {error && <Notice tone="bad">{error}</Notice>}
        {scheduled && <Field label={type === 'VISIT' ? 'Data e horário da visita' : 'Quando retornar'}><Input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} className="sm:max-w-64" /></Field>}
        <Textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder={scheduled ? 'Observação (opcional)' : type === 'CALL' ? 'Como foi a ligação?' : type === 'WHATSAPP' ? 'O que foi conversado?' : 'Anotação sobre o cliente ou a negociação'}
        />
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-muted">
            {lead.stage === 'NEW' && (type === 'CALL' || type === 'WHATSAPP') && 'O lead passará para "Em atendimento".'}
            {type === 'VISIT' && ['NEW', 'IN_SERVICE'].includes(lead.stage) && 'O lead passará para "Visita agendada".'}
          </p>
          <Button onClick={go} loading={busy}>{scheduled ? 'Agendar' : 'Registrar'}</Button>
        </div>
      </div>
    </Card>
  );
}

function DoneButton({ leadId, i, onChange }: { leadId: string; i: LeadInteraction; onChange: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <Button size="sm" variant="secondary" loading={busy} onClick={async () => { setBusy(true); try { await api(`/leads/${leadId}/interactions/${i.id}`, { method: 'PATCH', json: { done: !i.done } }); onChange(); } finally { setBusy(false); } }}>
      <Check className="size-3.5" /> {i.done ? 'Reabrir' : 'Feito'}
    </Button>
  );
}

function TimelineItem({ i, leadId, onChange }: { i: LeadInteraction; leadId: string; onChange: () => void }) {
  const Icon = ICONS[i.type];
  const system = i.type === 'SYSTEM' || i.type === 'STAGE_CHANGE';
  return (
    <li className="flex gap-3">
      <span className={cn('mt-0.5 grid size-8 shrink-0 place-items-center rounded-full', system ? 'bg-surface-2 text-muted' : 'bg-brand-soft text-brand')}><Icon className="size-4" /></span>
      <div className="min-w-0 flex-1">
        <p className="text-sm">
          <span className="font-medium">{INTERACTION_TYPE_LABELS[i.type]}</span>
          {i.scheduledAt && <span className={cn('ml-2 text-xs', i.done ? 'text-ok' : 'text-muted')}>{formatDate(i.scheduledAt, true)}{i.done ? ' · feito' : ''}</span>}
        </p>
        {i.content && <p className={cn('mt-0.5 text-sm whitespace-pre-wrap', system && 'text-muted')}>{i.content}</p>}
        <p className="mt-0.5 text-xs text-muted">{i.userName} · {formatDate(i.createdAt, true)}</p>
      </div>
      {i.scheduledAt && !i.done && <DoneButton leadId={leadId} i={i} onChange={onChange} />}
    </li>
  );
}

function EditLead({ lead, onDone }: { lead: Lead; onDone: () => void }) {
  const { can } = useAuth();
  const canAssign = can(PERMISSIONS.CRM_ASSIGN) && can(PERMISSIONS.USERS_VIEW);
  const users = useApi<{ id: string; name: string; isActive: boolean }[]>(canAssign ? '/users' : null);
  const [source, setSource] = useState<LeadSource>(lead.source);
  const [interest, setInterest] = useState(lead.interest ?? '');
  const [budget, setBudget] = useState<number | null>(lead.budgetCents);
  const [hasTradeIn, setHasTradeIn] = useState(lead.hasTradeIn);
  const [assignedToId, setAssignedToId] = useState(lead.assignedToId ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function go() {
    setBusy(true);
    setError(null);
    try {
      await api(`/leads/${lead.id}`, { method: 'PATCH', json: { source, interest, budgetCents: budget, hasTradeIn, ...(canAssign ? { assignedToId: assignedToId || null } : {}) } });
      onDone();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }
  return (
    <div className="space-y-4">
      {error && <Notice tone="bad">{error}</Notice>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Origem">
          <Select value={source} onChange={(e) => setSource(e.target.value as LeadSource)}>
            {LEAD_SOURCES.map((s) => <option key={s} value={s}>{LEAD_SOURCE_LABELS[s]}</option>)}
          </Select>
        </Field>
        {canAssign && (
          <Field label="Vendedor responsável">
            <Select value={assignedToId} onChange={(e) => setAssignedToId(e.target.value)}>
              {users.data?.filter((u) => u.isActive).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </Select>
          </Field>
        )}
        <Field label="O que procura" className="sm:col-span-2"><Input value={interest} onChange={(e) => setInterest(e.target.value)} /></Field>
        <Field label="Orçamento"><MoneyInput value={budget} onChange={setBudget} /></Field>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={hasTradeIn} onChange={(e) => setHasTradeIn(e.target.checked)} /> Tem veículo para troca</label>
      <div className="flex justify-end"><Button onClick={go} loading={busy}>Salvar</Button></div>
    </div>
  );
}

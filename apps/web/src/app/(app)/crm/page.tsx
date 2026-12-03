'use client';

import Link from 'next/link';
import { useEffect, useState, type DragEvent } from 'react';
import { useRouter } from 'next/navigation';
import { CalendarClock, Car, Check, Clock, Kanban, Phone, Plus, Repeat } from 'lucide-react';
import { LEAD_SOURCES, LEAD_SOURCE_LABELS, LEAD_STAGE_LABELS, OPEN_LEAD_STAGES, PERMISSIONS, formatCents, type LeadStage } from '@lojist/shared';
import { api, errorMessage } from '@/lib/api';
import { useApi, useDebounced, qs } from '@/lib/hooks';
import { useAuth } from '@/lib/auth';
import type { CrmMetrics, Lead } from '@/lib/types';
import { Button, Card, EmptyState, Input, Notice, PageHeader, Select, Spinner } from '@/components/ui';
import { Modal } from '@/components/modal';
import { LeadForm } from '@/components/lead-form';
import { LostDialog } from '@/components/lead-lost-dialog';
import { formatDate, relativeTime } from '@/components/domain';
import { cn } from '@/lib/cn';

const COLUMNS: { stage: LeadStage; accent: string }[] = [
  { stage: 'NEW', accent: 'bg-muted' },
  { stage: 'IN_SERVICE', accent: 'bg-brand' },
  { stage: 'VISIT_SCHEDULED', accent: 'bg-brand' },
  { stage: 'PROPOSAL', accent: 'bg-warn' },
  { stage: 'NEGOTIATION', accent: 'bg-warn' },
  { stage: 'WON', accent: 'bg-ok' },
  { stage: 'LOST', accent: 'bg-bad' },
];

export default function CrmPage() {
  const { can } = useAuth();
  const router = useRouter();
  const [tab, setTab] = useState<'funil' | 'agenda'>('funil');
  const [search, setSearch] = useState('');
  const [source, setSource] = useState('');
  const [assignedToId, setAssignedToId] = useState('');
  const q = useDebounced(search);
  const board = useApi<{ leads: Lead[]; truncated: boolean }>(`/leads${qs({ search: q, source, assignedToId })}`);
  const metrics = useApi<CrmMetrics>('/leads/metrics');
  const users = useApi<{ id: string; name: string; isActive: boolean }[]>(can(PERMISSIONS.CRM_VIEW_ALL) && can(PERMISSIONS.USERS_VIEW) ? '/users' : null);
  const [creating, setCreating] = useState(false);
  const m = metrics.data;

  return (
    <>
      <PageHeader
        title="CRM e funil de vendas"
        description={can(PERMISSIONS.CRM_VIEW_ALL) ? 'Oportunidades de toda a equipe, do primeiro contato à venda.' : 'Seus atendimentos, do primeiro contato à venda.'}
        actions={<Button onClick={() => setCreating(true)}><Plus className="size-4" /> Novo lead</Button>}
      />
      <Card className="mb-6 grid grid-cols-4 divide-x divide-border">
        {[
          { label: 'Leads no mês', value: m?.createdThisMonth ?? '—' },
          { label: 'Vendas', value: m?.wonThisMonth ?? '—', tone: 'text-ok' },
          { label: 'Perdidos', value: m?.lostThisMonth ?? '—' },
          { label: 'Conversão', value: m?.conversionBps != null ? `${(m.conversionBps / 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%` : '—', title: 'Ganhos ÷ oportunidades encerradas no mês' },
        ].map((x) => (
          <div key={x.label} className="px-3 py-3 sm:px-5 sm:py-4" title={x.title}>
            <p className="truncate text-[11px] text-muted sm:text-xs">{x.label}<span className="hidden sm:inline">{x.label !== 'Leads no mês' ? ' no mês' : ''}</span></p>
            <p className={cn('tabular mt-1 text-lg font-semibold sm:text-2xl', x.tone && x.value ? x.tone : '')}>{x.value}</p>
          </div>
        ))}
      </Card>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex self-start rounded-lg border border-border bg-surface p-0.5 text-sm">
          <button onClick={() => setTab('funil')} className={cn('inline-flex items-center gap-1.5 rounded-md px-4 py-1.5', tab === 'funil' ? 'bg-surface-2 font-medium' : 'text-muted')}><Kanban className="size-4" /> Funil</button>
          <button onClick={() => setTab('agenda')} className={cn('inline-flex items-center gap-1.5 rounded-md px-4 py-1.5', tab === 'agenda' ? 'bg-surface-2 font-medium' : 'text-muted')}><CalendarClock className="size-4" /> Agenda</button>
        </div>
        {tab === 'funil' && (
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <Input placeholder="Cliente, telefone, interesse" value={search} onChange={(e) => setSearch(e.target.value)} className="col-span-2 sm:w-56" />
            <Select value={source} onChange={(e) => setSource(e.target.value)} className="sm:w-40">
              <option value="">Todas as origens</option>
              {LEAD_SOURCES.map((s) => <option key={s} value={s}>{LEAD_SOURCE_LABELS[s]}</option>)}
            </Select>
            {users.data && (
              <Select value={assignedToId} onChange={(e) => setAssignedToId(e.target.value)} className="sm:w-44">
                <option value="">Todos os vendedores</option>
                {users.data.filter((u) => u.isActive).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
              </Select>
            )}
          </div>
        )}
      </div>

      {tab === 'funil' ? (
        board.error ? <Notice tone="bad">{board.error}</Notice> : !board.data ? <div className="grid place-items-center py-16"><Spinner /></div> : (
          <Board leads={board.data.leads} onChanged={() => { board.reload(); metrics.reload(); }} onCreate={() => setCreating(true)} />
        )
      ) : (
        <Agenda />
      )}

      <Modal open={creating} onClose={() => setCreating(false)} title="Novo lead" wide>
        {creating && <LeadForm onSaved={(l) => { setCreating(false); router.push(`/crm/${l.id}`); }} />}
      </Modal>
    </>
  );
}

function Board({ leads, onChanged, onCreate }: { leads: Lead[]; onChanged: () => void; onCreate: () => void }) {
  const [items, setItems] = useState(leads);
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<LeadStage | null>(null);
  const [losing, setLosing] = useState<Lead | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showClosed, setShowClosed] = useState(false);
  useEffect(() => setItems(leads), [leads]);
  const closedCount = items.filter((l) => l.stage === 'WON' || l.stage === 'LOST').length;
  const columns = COLUMNS.filter((c) => showClosed || OPEN_LEAD_STAGES.includes(c.stage));

  const byStage = (stage: LeadStage) => items.filter((l) => l.stage === stage);

  async function move(lead: Lead, stage: LeadStage) {
    if (lead.stage === stage) return;
    if (stage === 'WON') return setError('A etapa "Venda concluída" é marcada automaticamente quando a venda é concluída. Gere a proposta pela ficha do lead.');
    if (lead.stage === 'WON') return setError('Este lead já virou venda. Para reabrir, cancele a venda.');
    if (stage === 'LOST') return setLosing(lead);
    setError(null);
    const prev = items;
    setItems((xs) => xs.map((x) => (x.id === lead.id ? { ...x, stage } : x)));
    try {
      await api(`/leads/${lead.id}/stage`, { method: 'POST', json: { stage } });
      onChanged();
    } catch (err) {
      setItems(prev);
      setError(errorMessage(err));
    }
  }

  function onDrop(e: DragEvent, stage: LeadStage) {
    e.preventDefault();
    setOver(null);
    setDragging(null);
    const lead = items.find((l) => l.id === e.dataTransfer.getData('text/plain'));
    if (lead) move(lead, stage);
  }

  if (items.length === 0) {
    return <Card><EmptyState icon={<Kanban className="size-8" />} title="Nenhuma oportunidade no funil" description="Registre cada cliente interessado como lead para acompanhar o atendimento até a venda." action={<Button onClick={onCreate}>Criar primeiro lead</Button>} /></Card>;
  }

  return (
    <>
      {error && <div className="mb-3"><Notice tone="warn">{error}</Notice></div>}
      <div className="mb-2 flex items-center justify-between gap-3">
        <p className="text-xs text-muted"><span className="lg:hidden">Deslize para ver as etapas. Toque no lead para registrar contatos.</span><span className="hidden lg:inline">Arraste os cartões para mudar de etapa.</span></p>
        <button onClick={() => setShowClosed((v) => !v)} className="shrink-0 text-xs font-medium text-brand hover:underline">
          {showClosed ? 'Ocultar encerrados' : `Mostrar encerrados (${closedCount})`}
        </button>
      </div>
      <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
        {columns.map(({ stage, accent }) => {
          const list = byStage(stage);
          const closed = stage === 'WON' || stage === 'LOST';
          return (
            <section
              key={stage}
              aria-label={LEAD_STAGE_LABELS[stage]}
              onDragOver={(e) => { e.preventDefault(); setOver(stage); }}
              onDragLeave={() => setOver((s) => (s === stage ? null : s))}
              onDrop={(e) => onDrop(e, stage)}
              className={cn(
                'flex w-[82vw] max-w-[300px] shrink-0 snap-start flex-col rounded-xl border bg-surface-2/60 sm:w-72',
                !showClosed && 'lg:w-auto lg:max-w-none lg:min-w-0 lg:flex-1',
                over === stage && dragging ? 'border-brand bg-brand-soft/50' : 'border-border',
                closed && 'opacity-90',
              )}
            >
              <header className="flex items-center gap-2 border-b border-border px-3 py-2.5">
                <span className={cn('size-2 rounded-full', accent)} />
                <h2 className="text-sm font-semibold">{LEAD_STAGE_LABELS[stage]}</h2>
                <span className="ml-auto rounded-full bg-surface px-2 text-xs text-muted">{list.length}</span>
              </header>
              {closed && <p className="px-3 pt-2 text-[11px] text-muted">Últimos 30 dias</p>}
              <div className="flex min-h-24 flex-1 flex-col gap-2 p-2">
                {list.map((l) => (
                  <LeadCard key={l.id} lead={l} onDragStart={() => setDragging(l.id)} onDragEnd={() => { setDragging(null); setOver(null); }} />
                ))}
                {list.length === 0 && <p className="px-1 py-4 text-center text-xs text-muted">{stage === 'WON' ? 'Concluídas pela venda' : 'Arraste leads para cá'}</p>}
              </div>
            </section>
          );
        })}
      </div>
      {dragging && !showClosed && (
        <div
          onDragOver={(e) => { e.preventDefault(); setOver('LOST'); }}
          onDragLeave={() => setOver(null)}
          onDrop={(e) => onDrop(e, 'LOST')}
          className={cn('mt-1 hidden rounded-xl border-2 border-dashed py-4 text-center text-sm lg:block', over === 'LOST' ? 'border-bad bg-bad-soft text-bad' : 'border-border text-muted')}
        >
          Solte aqui para marcar como perdida
        </div>
      )}
      <Modal open={!!losing} onClose={() => setLosing(null)} title="Marcar oportunidade como perdida">
        {losing && <LostDialog leadId={losing.id} onDone={() => { setLosing(null); onChanged(); }} />}
      </Modal>
    </>
  );
}

function LeadCard({ lead: l, onDragStart, onDragEnd }: { lead: Lead; onDragStart: () => void; onDragEnd: () => void }) {
  const open = OPEN_LEAD_STAGES.includes(l.stage);
  return (
    <Link
      href={`/crm/${l.id}`}
      draggable
      onDragStart={(e) => { e.dataTransfer.setData('text/plain', l.id); e.dataTransfer.effectAllowed = 'move'; onDragStart(); }}
      onDragEnd={onDragEnd}
      className="block cursor-grab rounded-lg border border-border bg-surface p-3 shadow-sm transition hover:border-brand/40 hover:shadow active:cursor-grabbing"
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm leading-tight font-medium">{l.customer.name}</p>
        {l.hasTradeIn && <span title="Tem veículo para troca"><Repeat className="size-3.5 shrink-0 text-muted" /></span>}
      </div>
      {(l.vehicle || l.interest) && (
        <p className="mt-1 flex items-center gap-1 truncate text-xs text-muted">
          <Car className="size-3 shrink-0" /> {l.vehicle ? `${l.vehicle.brand} ${l.vehicle.model}` : l.interest}
        </p>
      )}
      {l.budgetCents && <p className="tabular mt-0.5 text-xs text-muted">Até {formatCents(l.budgetCents)}</p>}
      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]">
        <span className="rounded bg-surface-2 px-1.5 py-0.5 text-muted">{LEAD_SOURCE_LABELS[l.source]}</span>
        {open && l.nextActionAt && (
          <span className={cn('inline-flex items-center gap-1 rounded px-1.5 py-0.5', l.overdue ? 'bg-bad-soft text-bad' : 'bg-brand-soft text-brand')}>
            <Clock className="size-3" /> {relativeTime(l.nextActionAt)}
          </span>
        )}
        {l.stage === 'LOST' && l.lostReason && <span className="truncate text-bad">{l.lostReason}</span>}
      </div>
      {l.assignedToName && <p className="mt-2 truncate border-t border-border pt-2 text-[11px] text-muted">{l.assignedToName}</p>}
    </Link>
  );
}

interface AgendaItem {
  id: string;
  type: 'VISIT' | 'TASK';
  content: string | null;
  scheduledAt: string;
  done: boolean;
  overdue: boolean;
  userName: string;
  lead: { id: string; stage: LeadStage; assignedToName: string | null; interest: string | null; customer: { name: string; phone: string | null }; vehicle: { brand: string; model: string } | null };
}

function Agenda() {
  const { data, error, reload } = useApi<AgendaItem[]>('/leads/agenda');
  const [busy, setBusy] = useState<string | null>(null);
  async function done(i: AgendaItem) {
    setBusy(i.id);
    try {
      await api(`/leads/${i.lead.id}/interactions/${i.id}`, { method: 'PATCH', json: { done: true } });
      reload();
    } finally {
      setBusy(null);
    }
  }
  if (error) return <Notice tone="bad">{error}</Notice>;
  if (!data) return <div className="grid place-items-center py-16"><Spinner /></div>;
  if (data.length === 0) return <Card><EmptyState icon={<CalendarClock className="size-8" />} title="Nenhum compromisso pendente" description="Visitas e retornos agendados nos leads aparecem aqui." /></Card>;

  const groups = new Map<string, AgendaItem[]>();
  for (const i of data) {
    const key = i.overdue ? 'Atrasados' : new Date(i.scheduledAt).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' });
    groups.set(key, [...(groups.get(key) ?? []), i]);
  }
  return (
    <div className="space-y-6">
      {[...groups.entries()].map(([day, items]) => (
        <section key={day}>
          <h2 className={cn('mb-2 text-sm font-semibold capitalize', day === 'Atrasados' && 'text-bad')}>{day}</h2>
          <Card>
            <ul className="divide-y divide-border">
              {items.map((i) => (
                <li key={i.id} className="flex items-center gap-3 px-4 py-3">
                  <div className={cn('grid size-10 shrink-0 place-items-center rounded-lg', i.type === 'VISIT' ? 'bg-brand-soft text-brand' : 'bg-surface-2 text-muted')}>
                    {i.type === 'VISIT' ? <CalendarClock className="size-5" /> : <Phone className="size-5" />}
                  </div>
                  <Link href={`/crm/${i.lead.id}`} className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{i.type === 'VISIT' ? 'Visita' : 'Retorno'} · {i.lead.customer.name}</p>
                    <p className="truncate text-xs text-muted">
                      {new Date(i.scheduledAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                      {i.overdue && ` · ${formatDate(i.scheduledAt)}`}
                      {i.lead.vehicle ? ` · ${i.lead.vehicle.brand} ${i.lead.vehicle.model}` : i.lead.interest ? ` · ${i.lead.interest}` : ''}
                      {i.lead.assignedToName && ` · ${i.lead.assignedToName}`}
                    </p>
                  </Link>
                  <Button size="sm" variant="secondary" onClick={() => done(i)} loading={busy === i.id} aria-label="Marcar como feito"><Check className="size-4" /></Button>
                </li>
              ))}
            </ul>
          </Card>
        </section>
      ))}
    </div>
  );
}

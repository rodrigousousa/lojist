'use client';

import { useState } from 'react';
import { LEAD_SOURCES, LEAD_SOURCE_LABELS, PERMISSIONS, formatCents, formatPlate, type LeadSource } from '@lojist/shared';
import { api, errorMessage } from '@/lib/api';
import { useApi, useDebounced, qs } from '@/lib/hooks';
import { useAuth } from '@/lib/auth';
import type { Customer, Lead, Paged, Vehicle } from '@/lib/types';
import { Button, Field, Input, Notice, Select, Textarea } from './ui';
import { MoneyInput, dateTimeInput } from './domain';

/** Cadastro de lead: cliente existente ou cadastro rápido (nome + telefone). */
export function LeadForm({ onSaved }: { onSaved: (lead: Lead) => void }) {
  const { session, can } = useAuth();
  const canAssign = can(PERMISSIONS.CRM_ASSIGN) && can(PERMISSIONS.USERS_VIEW);
  const users = useApi<{ id: string; name: string; isActive: boolean }[]>(canAssign ? '/users' : null);
  const vehicles = useApi<Paged<Vehicle>>(can(PERMISSIONS.INVENTORY_VIEW) ? '/vehicles?pageSize=100' : null);

  const [mode, setMode] = useState<'new' | 'existing'>('new');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [existing, setExisting] = useState<Customer | null>(null);
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const found = useApi<Paged<Customer>>(mode === 'existing' && q.length >= 2 ? `/customers${qs({ search: q, pageSize: 8 })}` : null);

  const [source, setSource] = useState<LeadSource>('WHATSAPP');
  const [vehicleId, setVehicleId] = useState('');
  const [interest, setInterest] = useState('');
  const [budget, setBudget] = useState<number | null>(null);
  const [hasTradeIn, setHasTradeIn] = useState(false);
  const [assignedToId, setAssignedToId] = useState(session?.user.id ?? '');
  const [followUp, setFollowUp] = useState(dateTimeInput(24));
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const available = vehicles.data?.items.filter((v) => !['SOLD', 'WRITTEN_OFF'].includes(v.status)) ?? [];

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const lead = await api<Lead>('/leads', {
        method: 'POST',
        json: {
          customerId: mode === 'existing' ? existing?.id ?? null : null,
          customer: mode === 'new' ? { name, phone } : null,
          source,
          vehicleId: vehicleId || null,
          interest,
          budgetCents: budget,
          hasTradeIn,
          assignedToId: assignedToId || null,
          nextActionAt: followUp ? new Date(followUp).toISOString() : null,
          notes,
        },
      });
      onSaved(lead);
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      {error && <Notice tone="bad">{error}</Notice>}
      <div className="inline-flex rounded-lg border border-border p-0.5 text-sm">
        <button type="button" onClick={() => setMode('new')} className={`rounded-md px-3 py-1.5 ${mode === 'new' ? 'bg-surface-2 font-medium' : 'text-muted'}`}>Cliente novo</button>
        <button type="button" onClick={() => setMode('existing')} className={`rounded-md px-3 py-1.5 ${mode === 'existing' ? 'bg-surface-2 font-medium' : 'text-muted'}`}>Já é cliente</button>
      </div>
      {mode === 'new' ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nome do cliente"><Input value={name} onChange={(e) => setName(e.target.value)} autoFocus /></Field>
          <Field label="Telefone / WhatsApp"><Input inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="(11) 99999-9999" /></Field>
        </div>
      ) : existing ? (
        <div className="flex items-center justify-between rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm">
          <span className="font-medium">{existing.name}</span>
          <button className="text-xs text-brand" onClick={() => setExisting(null)}>Trocar</button>
        </div>
      ) : (
        <div className="relative">
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar por nome, telefone ou CPF" autoFocus />
          {found.data && (
            <ul className="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-lg border border-border bg-surface shadow-lg">
              {found.data.items.length === 0 && <li className="px-3 py-2 text-sm text-muted">Nenhum cliente encontrado.</li>}
              {found.data.items.map((c) => (
                <li key={c.id}><button className="w-full px-3 py-2 text-left text-sm hover:bg-surface-2" onClick={() => setExisting(c)}>{c.name} <span className="text-muted">{c.phone ?? ''}</span></button></li>
              ))}
            </ul>
          )}
        </div>
      )}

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
        <Field label="Veículo de interesse (estoque)" className="sm:col-span-2">
          <Select value={vehicleId} onChange={(e) => setVehicleId(e.target.value)}>
            <option value="">Nenhum específico</option>
            {available.map((v) => <option key={v.id} value={v.id}>{v.brand} {v.model} {v.yearModel ?? ''} {v.plate ? `· ${formatPlate(v.plate)}` : ''} {v.listPriceCents ? `· ${formatCents(v.listPriceCents)}` : ''}</option>)}
          </Select>
        </Field>
        <Field label="O que procura" className="sm:col-span-2"><Input value={interest} onChange={(e) => setInterest(e.target.value)} placeholder="Ex.: SUV automático, até 4 anos de uso" /></Field>
        <Field label="Orçamento"><MoneyInput value={budget} onChange={setBudget} /></Field>
        <Field label="Próximo retorno"><Input type="datetime-local" value={followUp} onChange={(e) => setFollowUp(e.target.value)} /></Field>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={hasTradeIn} onChange={(e) => setHasTradeIn(e.target.checked)} /> Tem veículo para dar na troca</label>
      <Field label="Anotações"><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Como chegou, preferências, condições de pagamento…" /></Field>
      <div className="flex justify-end"><Button onClick={save} loading={saving}>Criar lead</Button></div>
    </div>
  );
}

'use client';

import { useState } from 'react';
import { api, errorMessage } from '@/lib/api';
import type { Customer } from '@/lib/types';
import { Button, Field, Input, Notice, Textarea } from './ui';

export function CustomerForm({ customer, onSaved }: { customer?: Customer | null; onSaved: (c: Customer) => void }) {
  const [f, setF] = useState({
    name: customer?.name ?? '',
    document: customer?.document ?? '',
    phone: customer?.phone ?? '',
    email: customer?.email ?? '',
    city: customer?.city ?? '',
    notes: customer?.notes ?? '',
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const c = customer
        ? await api<Customer>(`/customers/${customer.id}`, { method: 'PUT', json: f })
        : await api<Customer>('/customers', { method: 'POST', json: f });
      onSaved(c);
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      {error && <Notice tone="bad">{error}</Notice>}
      <Field label="Nome completo"><Input value={f.name} onChange={set('name')} autoFocus /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Telefone / WhatsApp"><Input inputMode="tel" value={f.phone} onChange={set('phone')} /></Field>
        <Field label="CPF/CNPJ"><Input inputMode="numeric" value={f.document} onChange={set('document')} /></Field>
        <Field label="E-mail"><Input type="email" value={f.email} onChange={set('email')} /></Field>
        <Field label="Cidade"><Input value={f.city} onChange={set('city')} /></Field>
      </div>
      <Field label="Observações"><Textarea value={f.notes} onChange={set('notes')} /></Field>
      <div className="flex justify-end"><Button onClick={save} loading={saving}>Salvar cliente</Button></div>
    </div>
  );
}

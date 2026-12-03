'use client';

import { useState } from 'react';
import { LOST_REASONS } from '@lojist/shared';
import { api, errorMessage } from '@/lib/api';
import { Button, Field, Input, Notice } from './ui';

export function LostDialog({ leadId, onDone }: { leadId: string; onDone: () => void }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function go() {
    setBusy(true);
    setError(null);
    try {
      await api(`/leads/${leadId}/stage`, { method: 'POST', json: { stage: 'LOST', lostReason: reason } });
      onDone();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }
  return (
    <div className="space-y-4">
      {error && <Notice tone="bad">{error}</Notice>}
      <p className="text-sm text-muted">O motivo ajuda a entender onde a loja perde vendas. Os agendamentos pendentes deste lead serão encerrados.</p>
      <div className="flex flex-wrap gap-2">
        {LOST_REASONS.map((r) => (
          <button key={r} type="button" onClick={() => setReason(r)} className={`rounded-full border px-3 py-1 text-xs ${reason === r ? 'border-bad bg-bad-soft text-bad' : 'border-border hover:bg-surface-2'}`}>{r}</button>
        ))}
      </div>
      <Field label="Motivo"><Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ou descreva o motivo" /></Field>
      <div className="flex justify-end"><Button variant="danger" onClick={go} loading={busy} disabled={reason.trim().length < 3}>Marcar como perdida</Button></div>
    </div>
  );
}

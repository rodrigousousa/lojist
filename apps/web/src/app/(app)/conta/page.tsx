'use client';

import { useState } from 'react';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { Button, Card, CardHeader, Field, Input, Notice, PageHeader } from '@/components/ui';

export default function AccountPage() {
  const { session } = useAuth();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [msg, setMsg] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  async function save() {
    setMsg(null);
    if (next !== confirm) return setMsg({ tone: 'bad', text: 'A confirmação não confere com a nova senha.' });
    setSaving(true);
    try {
      await api('/auth/change-password', { method: 'POST', json: { currentPassword: current, newPassword: next } });
      setMsg({ tone: 'ok', text: 'Senha alterada. As sessões em outros dispositivos foram encerradas.' });
      setCurrent(''); setNext(''); setConfirm('');
    } catch (err) {
      setMsg({ tone: 'bad', text: errorMessage(err) });
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader title="Minha conta" description={`${session?.user.name} · ${session?.user.email}`} />
      <Card className="max-w-lg">
        <CardHeader title="Alterar senha" />
        <div className="space-y-4 p-5">
          <Field label="Senha atual"><Input type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} /></Field>
          <Field label="Nova senha" hint="Mínimo de 10 caracteres, com letras e números."><Input type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} /></Field>
          <Field label="Confirmar nova senha"><Input type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} /></Field>
          {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
          <Button onClick={save} loading={saving}>Alterar senha</Button>
        </div>
      </Card>
    </>
  );
}

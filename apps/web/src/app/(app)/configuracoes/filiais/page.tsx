'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { useAuth } from '@/lib/auth';
import { Badge, Button, Card, Field, Input, Notice, PageHeader, Spinner, Table, Td, Th } from '@/components/ui';
import { Modal } from '@/components/modal';

interface BranchRow { id: string; name: string; city: string | null; state: string | null; address: string | null; phone: string | null; isMain: boolean; isActive: boolean; _count: { vehicles: number; userAccess: number } }

export default function BranchesPage() {
  const branches = useApi<BranchRow[]>('/branches');
  const { reload: reloadSession } = useAuth();
  const [editing, setEditing] = useState<BranchRow | 'new' | null>(null);
  return (
    <>
      <PageHeader title="Filiais" description="Unidades da concessionária. O estoque e as avaliações podem ser separados por filial." actions={<Button onClick={() => setEditing('new')}><Plus className="size-4" /> Nova filial</Button>} />
      <Card>
        {!branches.data ? <div className="grid place-items-center py-16"><Spinner /></div> : (
          <Table>
            <thead><tr><Th>Filial</Th><Th>Cidade</Th><Th className="text-right">Veículos</Th><Th>Situação</Th><Th /></tr></thead>
            <tbody>
              {branches.data.map((b) => (
                <tr key={b.id}>
                  <Td className="font-medium">{b.name} {b.isMain && <Badge tone="brand" className="ml-1">Matriz</Badge>}</Td>
                  <Td className="text-muted">{[b.city, b.state].filter(Boolean).join(' / ') || '—'}</Td>
                  <Td className="tabular text-right">{b._count.vehicles}</Td>
                  <Td>{b.isActive ? <Badge tone="ok">Ativa</Badge> : <Badge>Inativa</Badge>}</Td>
                  <Td className="text-right"><Button size="sm" variant="ghost" onClick={() => setEditing(b)}>Editar</Button></Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing === 'new' ? 'Nova filial' : 'Editar filial'}>
        {editing && <BranchForm branch={editing === 'new' ? null : editing} onDone={() => { setEditing(null); branches.reload(); reloadSession(); }} />}
      </Modal>
    </>
  );
}

function BranchForm({ branch, onDone }: { branch: BranchRow | null; onDone: () => void }) {
  const [f, setF] = useState({ name: branch?.name ?? '', city: branch?.city ?? '', state: branch?.state ?? '', address: branch?.address ?? '', phone: branch?.phone ?? '', isActive: branch?.isActive ?? true });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));
  async function save() {
    setSaving(true);
    setError(null);
    try {
      if (branch) await api(`/branches/${branch.id}`, { method: 'PUT', json: f });
      else await api('/branches', { method: 'POST', json: f });
      onDone();
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  }
  return (
    <div className="space-y-4">
      {error && <Notice tone="bad">{error}</Notice>}
      <Field label="Nome"><Input value={f.name} onChange={set('name')} /></Field>
      <div className="grid grid-cols-[1fr_90px] gap-3">
        <Field label="Cidade"><Input value={f.city} onChange={set('city')} /></Field>
        <Field label="UF"><Input value={f.state} maxLength={2} onChange={set('state')} className="uppercase" /></Field>
      </div>
      <Field label="Endereço"><Input value={f.address} onChange={set('address')} /></Field>
      <Field label="Telefone"><Input value={f.phone} onChange={set('phone')} /></Field>
      {branch && !branch.isMain && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.isActive} onChange={(e) => setF((s) => ({ ...s, isActive: e.target.checked }))} /> Filial ativa</label>}
      <div className="flex justify-end"><Button onClick={save} loading={saving}>Salvar</Button></div>
    </div>
  );
}

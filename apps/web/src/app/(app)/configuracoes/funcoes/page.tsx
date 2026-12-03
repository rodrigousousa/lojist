'use client';

import { useState } from 'react';
import { Lock, Plus } from 'lucide-react';
import type { PermissionGroup } from '@lojist/shared';
import { api, errorMessage } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { useAuth } from '@/lib/auth';
import { Badge, Button, Card, Field, Input, Notice, PageHeader, Spinner } from '@/components/ui';
import { Modal } from '@/components/modal';

interface RoleRow { id: string; key: string | null; name: string; description: string | null; permissions: string[]; isSystem: boolean; _count: { users: number } }

export default function RolesPage() {
  const roles = useApi<RoleRow[]>('/roles');
  const catalog = useApi<PermissionGroup[]>('/roles/catalog');
  const [editing, setEditing] = useState<RoleRow | 'new' | null>(null);
  const { session } = useAuth();

  return (
    <>
      <PageHeader title="Funções e permissões" description="Defina o que cada função pode fazer. A função Administrador sempre possui acesso total." actions={<Button onClick={() => setEditing('new')}><Plus className="size-4" /> Nova função</Button>} />
      {!roles.data || !catalog.data ? <div className="grid place-items-center py-16"><Spinner /></div> : (
        <div className="grid gap-4 md:grid-cols-2">
          {roles.data.map((r) => {
            const locked = r.key === 'admin' || r.id === session?.user.role?.id;
            return (
              <Card key={r.id} className="flex flex-col p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-medium">{r.name} {r.isSystem && <Badge className="ml-1">Padrão</Badge>}</p>
                    <p className="mt-1 text-sm text-muted">{r.description}</p>
                  </div>
                  <span className="text-xs text-muted">{r._count.users} usuário(s)</span>
                </div>
                <p className="mt-3 text-xs text-muted">{r.key === 'admin' ? 'Todas as permissões' : `${r.permissions.length} permissão(ões)`}</p>
                <div className="mt-4 flex-1" />
                {locked ? (
                  <p className="flex items-center gap-1 text-xs text-muted"><Lock className="size-3" /> {r.key === 'admin' ? 'Não editável' : 'Sua própria função não pode ser alterada por você'}</p>
                ) : (
                  <Button size="sm" variant="secondary" className="self-start" onClick={() => setEditing(r)}>Editar permissões</Button>
                )}
              </Card>
            );
          })}
        </div>
      )}
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing === 'new' ? 'Nova função' : `Função: ${editing?.name ?? ''}`} wide>
        {editing && catalog.data && <RoleForm role={editing === 'new' ? null : editing} catalog={catalog.data} onDone={() => { setEditing(null); roles.reload(); }} />}
      </Modal>
    </>
  );
}

function RoleForm({ role, catalog, onDone }: { role: RoleRow | null; catalog: PermissionGroup[]; onDone: () => void }) {
  const { session } = useAuth();
  const mine = session?.user.permissions ?? [];
  const isAdmin = session?.user.role?.key === 'admin';
  const [name, setName] = useState(role?.name ?? '');
  const [description, setDescription] = useState(role?.description ?? '');
  const [perms, setPerms] = useState<string[]>(role?.permissions ?? []);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const json = { name, description, permissions: perms };
      if (role) await api(`/roles/${role.id}`, { method: 'PUT', json });
      else await api('/roles', { method: 'POST', json });
      onDone();
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  }

  async function remove() {
    if (!role || !confirm(`Excluir a função ${role.name}?`)) return;
    try {
      await api(`/roles/${role.id}`, { method: 'DELETE' });
      onDone();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <div className="space-y-5">
      {error && <Notice tone="bad">{error}</Notice>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nome"><Input value={name} onChange={(e) => setName(e.target.value)} disabled={role?.isSystem} /></Field>
        <Field label="Descrição"><Input value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
      </div>
      <div className="space-y-4">
        {catalog.map((g) => (
          <div key={g.module}>
            <p className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">{g.module}</p>
            <div className="space-y-1.5 rounded-lg border border-border p-3">
              {g.permissions.map((p) => {
                const sensitive = p.key === 'policy.manage';
                const blocked = !mine.includes(p.key) || (sensitive && !isAdmin);
                return (
                  <label key={p.key} className={`flex items-start gap-2 text-sm ${blocked ? 'opacity-50' : ''}`}>
                    <input type="checkbox" className="mt-0.5" disabled={blocked} checked={perms.includes(p.key)} onChange={(e) => setPerms((s) => (e.target.checked ? [...s, p.key] : s.filter((x) => x !== p.key)))} />
                    <span>
                      {p.label} {sensitive && <Badge tone="warn" className="ml-1">Sensível</Badge>}
                      {p.description && <span className="block text-xs text-muted">{p.description}</span>}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="flex justify-between gap-2">
        {role && !role.isSystem ? <Button variant="ghost" onClick={remove}>Excluir função</Button> : <span />}
        <Button onClick={save} loading={saving}>Salvar</Button>
      </div>
    </div>
  );
}

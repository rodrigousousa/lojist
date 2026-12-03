'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { PERMISSIONS } from '@lojist/shared';
import { api, errorMessage } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { useAuth } from '@/lib/auth';
import { Badge, Button, Card, Field, Input, Notice, PageHeader, Select, Spinner, Table, Td, Th } from '@/components/ui';
import { Modal } from '@/components/modal';
import { formatDate } from '@/components/domain';

interface UserRow {
  id: string; name: string; email: string; isActive: boolean; allBranches: boolean; lastLoginAt: string | null;
  role: { id: string; key: string | null; name: string } | null; branches: { id: string; name: string }[];
}
interface RoleRow { id: string; key: string | null; name: string }
interface BranchRow { id: string; name: string; isActive: boolean }

export default function UsersPage() {
  const { can, session } = useAuth();
  const users = useApi<UserRow[]>('/users');
  const roles = useApi<RoleRow[]>('/roles');
  const branches = useApi<BranchRow[]>(can(PERMISSIONS.BRANCHES_MANAGE) ? '/branches' : null);
  const [editing, setEditing] = useState<UserRow | 'new' | null>(null);
  const canManage = can(PERMISSIONS.USERS_MANAGE);
  const branchOptions = branches.data?.filter((b) => b.isActive) ?? session?.branches ?? [];

  return (
    <>
      <PageHeader title="Usuários" description="Equipe com acesso à plataforma." actions={canManage && <Button onClick={() => setEditing('new')}><Plus className="size-4" /> Novo usuário</Button>} />
      <Card>
        {users.error && <div className="p-4"><Notice tone="bad">{users.error}</Notice></div>}
        {!users.data ? <div className="grid place-items-center py-16"><Spinner /></div> : (
          <Table>
            <thead><tr><Th>Nome</Th><Th>Função</Th><Th>Filiais</Th><Th>Último acesso</Th><Th>Situação</Th><Th /></tr></thead>
            <tbody>
              {users.data.map((u) => (
                <tr key={u.id}>
                  <Td><p className="font-medium">{u.name}</p><p className="text-xs text-muted">{u.email}</p></Td>
                  <Td>{u.role?.name}</Td>
                  <Td className="text-muted">{u.allBranches ? 'Todas' : u.branches.map((b) => b.name).join(', ')}</Td>
                  <Td className="text-muted">{u.lastLoginAt ? formatDate(u.lastLoginAt, true) : 'Nunca'}</Td>
                  <Td>{u.isActive ? <Badge tone="ok">Ativo</Badge> : <Badge>Inativo</Badge>}</Td>
                  <Td className="text-right">{canManage && <Button size="sm" variant="ghost" onClick={() => setEditing(u)}>Editar</Button>}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing === 'new' ? 'Novo usuário' : 'Editar usuário'}>
        {editing && (
          <UserForm
            user={editing === 'new' ? null : editing}
            roles={roles.data ?? []}
            branches={branchOptions}
            isSelf={editing !== 'new' && editing.id === session?.user.id}
            onDone={() => { setEditing(null); users.reload(); }}
          />
        )}
      </Modal>
    </>
  );
}

function UserForm({ user, roles, branches, isSelf, onDone }: { user: UserRow | null; roles: RoleRow[]; branches: { id: string; name: string }[]; isSelf: boolean; onDone: () => void }) {
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [password, setPassword] = useState('');
  const [roleId, setRoleId] = useState(user?.role?.id ?? roles.find((r) => r.key === 'vendedor')?.id ?? '');
  const [allBranches, setAllBranches] = useState(user?.allBranches ?? false);
  const [branchIds, setBranchIds] = useState<string[]>(user?.branches.map((b) => b.id) ?? (branches.length === 1 ? [branches[0].id] : []));
  const [isActive, setIsActive] = useState(user?.isActive ?? true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const isAdminRole = roles.find((r) => r.id === roleId)?.key === 'admin';

  async function save() {
    setSaving(true);
    setError(null);
    try {
      if (user) await api(`/users/${user.id}`, { method: 'PATCH', json: { name, roleId, allBranches, branchIds, isActive } });
      else await api('/users', { method: 'POST', json: { name, email, password, roleId, allBranches, branchIds } });
      onDone();
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      {error && <Notice tone="bad">{error}</Notice>}
      <Field label="Nome"><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>
      <Field label="E-mail"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} disabled={!!user} /></Field>
      {!user && <Field label="Senha inicial" hint="Mínimo de 10 caracteres, com letras e números."><Input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>}
      <Field label="Função">
        <Select value={roleId} onChange={(e) => setRoleId(e.target.value)} disabled={isSelf}>
          {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </Select>
      </Field>
      {!isAdminRole && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted">Acesso às filiais</p>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={allBranches} onChange={(e) => setAllBranches(e.target.checked)} /> Todas as filiais</label>
          {!allBranches && (
            <div className="grid gap-1.5 rounded-lg border border-border p-3 sm:grid-cols-2">
              {branches.map((b) => (
                <label key={b.id} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={branchIds.includes(b.id)} onChange={(e) => setBranchIds((ids) => (e.target.checked ? [...ids, b.id] : ids.filter((x) => x !== b.id)))} />
                  {b.name}
                </label>
              ))}
            </div>
          )}
        </div>
      )}
      {user && !isSelf && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} /> Usuário ativo</label>}
      <div className="flex justify-end gap-2 pt-2"><Button onClick={save} loading={saving}>Salvar</Button></div>
    </div>
  );
}

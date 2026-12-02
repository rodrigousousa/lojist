'use client';

import { useState } from 'react';
import { Contact, Plus } from 'lucide-react';
import { PERMISSIONS } from '@lojist/shared';
import { useApi, useDebounced, qs } from '@/lib/hooks';
import { useAuth } from '@/lib/auth';
import type { Customer, Paged } from '@/lib/types';
import { Button, Card, EmptyState, Input, Notice, PageHeader, Spinner, Table, Td, Th } from '@/components/ui';
import { Modal } from '@/components/modal';
import { CustomerForm } from '@/components/customer-form';
import { Pagination, formatDocument, formatPhone } from '@/components/domain';

export default function CustomersPage() {
  const { can } = useAuth();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const q = useDebounced(search);
  const { data, error, reload } = useApi<Paged<Customer>>(`/customers${qs({ search: q, page })}`);
  const [editing, setEditing] = useState<Customer | 'new' | null>(null);
  const canManage = can(PERMISSIONS.CUSTOMERS_MANAGE);

  return (
    <>
      <PageHeader title="Clientes" description="Compradores e interessados." actions={canManage && <Button onClick={() => setEditing('new')}><Plus className="size-4" /> Novo cliente</Button>} />
      <Card>
        <div className="border-b border-border p-4"><Input placeholder="Buscar por nome, telefone, CPF ou e-mail" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} className="sm:max-w-sm" /></div>
        {error && <div className="p-4"><Notice tone="bad">{error}</Notice></div>}
        {!data ? <div className="grid place-items-center py-16"><Spinner /></div> : data.items.length === 0 ? (
          <EmptyState icon={<Contact className="size-8" />} title="Nenhum cliente encontrado" />
        ) : (
          <>
            <ul className="divide-y divide-border md:hidden">
              {data.items.map((c) => (
                <li key={c.id}>
                  <button className="w-full px-4 py-3 text-left" onClick={() => canManage && setEditing(c)}>
                    <p className="text-sm font-medium">{c.name}</p>
                    <p className="text-xs text-muted">{formatPhone(c.phone)} · {c._count?.sales ?? 0} compra(s)</p>
                  </button>
                </li>
              ))}
            </ul>
            <div className="hidden md:block">
              <Table>
                <thead><tr><Th>Nome</Th><Th>Telefone</Th><Th>CPF/CNPJ</Th><Th>E-mail</Th><Th>Cidade</Th><Th className="text-right">Compras</Th><Th /></tr></thead>
                <tbody>
                  {data.items.map((c) => (
                    <tr key={c.id}>
                      <Td className="font-medium">{c.name}</Td>
                      <Td>{formatPhone(c.phone)}</Td>
                      <Td className="text-muted">{formatDocument(c.document)}</Td>
                      <Td className="text-muted">{c.email ?? '—'}</Td>
                      <Td className="text-muted">{c.city ?? '—'}</Td>
                      <Td className="tabular text-right">{c._count?.sales ?? 0}</Td>
                      <Td className="text-right">{canManage && <Button size="sm" variant="ghost" onClick={() => setEditing(c)}>Editar</Button>}</Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
            <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} />
          </>
        )}
      </Card>
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing === 'new' ? 'Novo cliente' : 'Editar cliente'}>
        {editing && <CustomerForm customer={editing === 'new' ? null : editing} onSaved={() => { setEditing(null); reload(); }} />}
      </Modal>
    </>
  );
}

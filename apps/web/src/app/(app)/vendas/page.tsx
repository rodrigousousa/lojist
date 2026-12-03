'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Handshake, Plus } from 'lucide-react';
import { formatCents, formatPlate } from '@lojist/shared';
import { useApi, useDebounced, qs } from '@/lib/hooks';
import type { Paged } from '@/lib/types';
import { Button, Card, EmptyState, Input, Notice, PageHeader, Select, Spinner, Table, Td, Th } from '@/components/ui';
import { Pagination, SaleStatusBadge, formatDate } from '@/components/domain';

interface Row {
  id: string; number: number; status: 'PROPOSAL' | 'COMPLETED' | 'CANCELED'; priceCents: number; sellerName: string; createdAt: string; completedAt: string | null;
  vehicle: { id: string; brand: string; model: string; yearModel: number | null; plate: string | null };
  customer: { id: string; name: string } | null;
}

export default function SalesPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const q = useDebounced(search);
  const { data, error } = useApi<Paged<Row>>(`/sales${qs({ search: q, status, page })}`);

  return (
    <>
      <PageHeader title="Vendas" description="Propostas e vendas de veículos." actions={<Link href="/vendas/nova"><Button><Plus className="size-4" /> Nova venda</Button></Link>} />
      <Card>
        <div className="grid grid-cols-2 gap-3 border-b border-border p-4 sm:flex">
          <Input placeholder="Nº, cliente, placa ou modelo" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} className="col-span-2 sm:max-w-xs" />
          <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="col-span-2 sm:max-w-48">
            <option value="">Todas</option>
            <option value="PROPOSAL">Propostas</option>
            <option value="COMPLETED">Concluídas</option>
            <option value="CANCELED">Canceladas</option>
          </Select>
        </div>
        {error && <div className="p-4"><Notice tone="bad">{error}</Notice></div>}
        {!data ? <div className="grid place-items-center py-16"><Spinner /></div> : data.items.length === 0 ? (
          <EmptyState icon={<Handshake className="size-8" />} title="Nenhuma venda encontrada" description="Registre uma proposta a partir de um veículo do estoque." action={<Link href="/vendas/nova"><Button>Nova venda</Button></Link>} />
        ) : (
          <>
            <ul className="divide-y divide-border md:hidden">
              {data.items.map((s) => (
                <li key={s.id}>
                  <Link href={`/vendas/${s.id}`} className="block px-4 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-medium">#{s.number} · {s.vehicle.brand} {s.vehicle.model}</p>
                      <SaleStatusBadge status={s.status} />
                    </div>
                    <p className="mt-0.5 text-xs text-muted">{s.customer?.name ?? 'Sem cliente'} · {s.sellerName}</p>
                    <p className="tabular mt-1 text-sm font-medium">{formatCents(s.priceCents)}</p>
                  </Link>
                </li>
              ))}
            </ul>
            <div className="hidden md:block">
              <Table>
                <thead><tr><Th>Nº</Th><Th>Veículo</Th><Th>Cliente</Th><Th>Vendedor</Th><Th className="text-right">Valor</Th><Th>Situação</Th><Th>Data</Th></tr></thead>
                <tbody>
                  {data.items.map((s) => (
                    <tr key={s.id} className="hover:bg-surface-2/60">
                      <Td><Link href={`/vendas/${s.id}`} className="font-medium text-brand">#{s.number}</Link></Td>
                      <Td><Link href={`/vendas/${s.id}`}>{s.vehicle.brand} {s.vehicle.model} <span className="text-muted">{s.vehicle.yearModel}</span>{s.vehicle.plate && <span className="ml-1 font-mono text-xs text-muted">{formatPlate(s.vehicle.plate)}</span>}</Link></Td>
                      <Td>{s.customer?.name ?? <span className="text-muted">—</span>}</Td>
                      <Td className="text-muted">{s.sellerName}</Td>
                      <Td className="tabular text-right font-medium">{formatCents(s.priceCents)}</Td>
                      <Td><SaleStatusBadge status={s.status} /></Td>
                      <Td className="text-muted">{formatDate(s.completedAt ?? s.createdAt)}</Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
            <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} />
          </>
        )}
      </Card>
    </>
  );
}

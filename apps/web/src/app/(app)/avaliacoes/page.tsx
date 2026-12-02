'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ClipboardCheck, Plus } from 'lucide-react';
import { formatCents, formatPlate } from '@lojist/shared';
import { useApi, useDebounced, qs } from '@/lib/hooks';
import type { Paged } from '@/lib/types';
import { Button, Card, EmptyState, Input, Notice, PageHeader, Select, Spinner, Table, Td, Th } from '@/components/ui';
import { Pagination, ResultBadge, formatDate, vehicleTitle } from '@/components/domain';

interface Row {
  id: string; plate: string | null; brand: string | null; model: string | null; version: string | null; yearModel: number | null;
  fipeValueCents: number | null; askingPriceCents: number | null; negotiatedPriceCents: number | null; maxPurchasePriceCents: number | null;
  result: 'WITHIN_POLICY' | 'OUTSIDE_POLICY' | 'PENDING'; userName: string; createdAt: string; vehicleId: string | null;
}

export default function EvaluationsPage() {
  const [search, setSearch] = useState('');
  const [result, setResult] = useState('');
  const [page, setPage] = useState(1);
  const q = useDebounced(search);
  const { data, loading, error } = useApi<Paged<Row>>(`/evaluations${qs({ search: q, result, page })}`);

  return (
    <>
      <PageHeader
        title="Avaliações"
        description="Histórico de avaliações de compra realizadas pela equipe."
        actions={<Link href="/avaliacoes/nova"><Button><Plus className="size-4" /> Nova avaliação</Button></Link>}
      />
      <Card>
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row">
          <Input placeholder="Buscar por placa, marca ou modelo" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} className="sm:max-w-xs" />
          <Select value={result} onChange={(e) => { setResult(e.target.value); setPage(1); }} className="sm:max-w-52">
            <option value="">Todos os resultados</option>
            <option value="WITHIN_POLICY">Dentro da política</option>
            <option value="OUTSIDE_POLICY">Fora da política</option>
            <option value="PENDING">Aguardando avaliação</option>
          </Select>
        </div>
        {error && <div className="p-4"><Notice tone="bad">{error}</Notice></div>}
        {loading && !data ? (
          <div className="grid place-items-center py-16"><Spinner /></div>
        ) : data && data.items.length === 0 ? (
          <EmptyState icon={<ClipboardCheck className="size-8" />} title="Nenhuma avaliação encontrada" description="Avalie um veículo para verificar se a compra atende à política da sua loja." action={<Link href="/avaliacoes/nova"><Button>Avaliar veículo</Button></Link>} />
        ) : (
          <>
            <ul className="divide-y divide-border md:hidden">
              {data?.items.map((e) => (
                <li key={e.id}>
                  <Link href={`/avaliacoes/${e.id}`} className="block px-4 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-medium">{vehicleTitle(e)} {e.yearModel && <span className="text-muted">{e.yearModel}</span>}</p>
                      <ResultBadge result={e.result} />
                    </div>
                    <p className="mt-0.5 text-xs text-muted">{e.plate ? formatPlate(e.plate) : 'Sem placa'} · {e.userName} · {formatDate(e.createdAt, true)}</p>
                    <p className="tabular mt-1 text-xs text-muted">Preço {formatCents(e.negotiatedPriceCents ?? e.askingPriceCents)} · FIPE {formatCents(e.fipeValueCents)} · Máx. {formatCents(e.maxPurchasePriceCents)}</p>
                  </Link>
                </li>
              ))}
            </ul>
            <div className="hidden md:block">
            <Table>
              <thead>
                <tr><Th>Veículo</Th><Th className="text-right">FIPE</Th><Th className="text-right">Preço</Th><Th className="text-right">Máximo</Th><Th>Resultado</Th><Th>Responsável</Th></tr>
              </thead>
              <tbody>
                {data?.items.map((e) => (
                  <tr key={e.id} className="hover:bg-surface-2/60">
                    <Td>
                      <Link href={`/avaliacoes/${e.id}`} className="block">
                        <p className="font-medium">{vehicleTitle(e)} {e.yearModel && <span className="text-muted">{e.yearModel}</span>}</p>
                        <p className="text-xs text-muted">{e.plate ? <span className="font-mono">{formatPlate(e.plate)}</span> : 'Sem placa'} · {formatDate(e.createdAt, true)}{e.vehicleId && ' · no estoque'}</p>
                      </Link>
                    </Td>
                    <Td className="tabular text-right">{formatCents(e.fipeValueCents)}</Td>
                    <Td className="tabular text-right">{formatCents(e.negotiatedPriceCents ?? e.askingPriceCents)}</Td>
                    <Td className="tabular text-right">{formatCents(e.maxPurchasePriceCents)}</Td>
                    <Td><ResultBadge result={e.result} /></Td>
                    <Td className="text-muted">{e.userName}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
            </div>
            {data && <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} />}
          </>
        )}
      </Card>
    </>
  );
}

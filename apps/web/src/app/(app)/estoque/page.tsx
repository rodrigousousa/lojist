'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Car, ImageOff, Plus } from 'lucide-react';
import { PERMISSIONS, VEHICLE_STATUSES, VEHICLE_STATUS_LABELS, formatCents, formatPlate } from '@lojist/shared';
import { useApi, useDebounced, qs } from '@/lib/hooks';
import { useAuth } from '@/lib/auth';
import { apiBlobUrl } from '@/lib/api';
import type { Paged, Vehicle } from '@/lib/types';
import { Button, Card, EmptyState, Input, Notice, PageHeader, Select, Spinner, Table, Td, Th } from '@/components/ui';
import { MoneyInput, Pagination, StatusBadge, formatDate } from '@/components/domain';

function Thumb({ vehicleId, photoId }: { vehicleId: string; photoId?: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!photoId) return;
    let revoked: string | null = null;
    apiBlobUrl(`/vehicles/${vehicleId}/photos/${photoId}`).then((u) => { revoked = u; setUrl(u); }).catch(() => undefined);
    return () => { if (revoked) URL.revokeObjectURL(revoked); };
  }, [vehicleId, photoId]);
  return (
    <div className="grid h-12 w-16 shrink-0 place-items-center overflow-hidden rounded-md bg-surface-2 text-muted">
      {url ? <img src={url} alt="" className="h-full w-full object-cover" /> : <ImageOff className="size-4" />}
    </div>
  );
}

export default function InventoryPage() {
  const { can, session } = useAuth();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [brand, setBrand] = useState('');
  const [branchId, setBranchId] = useState('');
  const [yearMin, setYearMin] = useState('');
  const [priceMax, setPriceMax] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const q = useDebounced(search);
  const ym = useDebounced(yearMin);
  const pm = useDebounced(priceMax);
  const { data, loading, error } = useApi<Paged<Vehicle & { photos: { id: string }[] }> & { brands: string[] }>(
    `/vehicles${qs({ search: q, status, brand, branchId, yearMin: ym, priceMax: pm, page })}`,
  );
  const seeCosts = can(PERMISSIONS.INVENTORY_VIEW_COSTS);
  const reset = () => setPage(1);

  return (
    <>
      <PageHeader
        title="Estoque"
        description="Veículos da loja em todas as etapas, da negociação à venda."
        actions={can(PERMISSIONS.INVENTORY_MANAGE) && <Link href="/estoque/novo"><Button><Plus className="size-4" /> Cadastrar veículo</Button></Link>}
      />
      <Card>
        <div className="grid grid-cols-2 gap-3 border-b border-border p-4 lg:grid-cols-6">
          <Input placeholder="Placa, marca, modelo…" value={search} onChange={(e) => { setSearch(e.target.value); reset(); }} className="col-span-2" />
          <Select value={status} onChange={(e) => { setStatus(e.target.value); reset(); }}>
            <option value="">Status: todos (exceto baixados)</option>
            {VEHICLE_STATUSES.map((s) => <option key={s} value={s}>{VEHICLE_STATUS_LABELS[s]}</option>)}
          </Select>
          <Select value={brand} onChange={(e) => { setBrand(e.target.value); reset(); }}>
            <option value="">Todas as marcas</option>
            {data?.brands.map((b) => <option key={b} value={b}>{b}</option>)}
          </Select>
          <Input placeholder="Ano mínimo" inputMode="numeric" maxLength={4} value={yearMin} onChange={(e) => { setYearMin(e.target.value.replace(/\D/g, '')); reset(); }} />
          <MoneyInput placeholder="Preço até" value={priceMax} onChange={(v) => { setPriceMax(v); reset(); }} />
          {session && session.branches.length > 1 && (
            <Select value={branchId} onChange={(e) => { setBranchId(e.target.value); reset(); }}>
              <option value="">Todas as filiais</option>
              {session.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </Select>
          )}
        </div>
        {error && <div className="p-4"><Notice tone="bad">{error}</Notice></div>}
        {loading && !data ? (
          <div className="grid place-items-center py-16"><Spinner /></div>
        ) : data && data.items.length === 0 ? (
          <EmptyState icon={<Car className="size-8" />} title="Nenhum veículo encontrado" description="Ajuste os filtros ou cadastre um veículo." />
        ) : (
          <>
            <ul className="divide-y divide-border md:hidden">
              {data?.items.map((v) => (
                <li key={v.id}>
                  <Link href={`/estoque/${v.id}`} className="flex items-center gap-3 px-4 py-3">
                    <Thumb vehicleId={v.id} photoId={v.photos[0]?.id} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{v.brand} {v.model} <span className="text-muted">{v.yearModel}</span></p>
                      <p className="truncate text-xs text-muted">{v.plate ? formatPlate(v.plate) : 'Sem placa'}{v.mileage != null && ` · ${v.mileage.toLocaleString('pt-BR')} km`}</p>
                      <div className="mt-1 flex items-center justify-between gap-2">
                        <StatusBadge status={v.status} />
                        <span className="tabular text-sm font-medium">{formatCents(v.listPriceCents)}</span>
                      </div>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
            <div className="hidden md:block">
            <Table>
              <thead>
                <tr>
                  <Th>Veículo</Th><Th>Status</Th><Th>Filial</Th><Th className="text-right">Km</Th>
                  {seeCosts && <Th className="text-right">Aquisição</Th>}
                  <Th className="text-right">FIPE</Th><Th className="text-right">Anunciado</Th><Th>Entrada</Th>
                </tr>
              </thead>
              <tbody>
                {data?.items.map((v) => (
                  <tr key={v.id} className="hover:bg-surface-2/60">
                    <Td>
                      <Link href={`/estoque/${v.id}`} className="flex items-center gap-3">
                        <Thumb vehicleId={v.id} photoId={v.photos[0]?.id} />
                        <div>
                          <p className="font-medium">{v.brand} {v.model} <span className="text-muted">{v.yearModel}</span></p>
                          <p className="text-xs text-muted">{v.plate ? <span className="font-mono">{formatPlate(v.plate)}</span> : 'Sem placa'}{v.version && ` · ${v.version}`}</p>
                        </div>
                      </Link>
                    </Td>
                    <Td><StatusBadge status={v.status} /></Td>
                    <Td className="text-muted">{v.branch?.name}</Td>
                    <Td className="tabular text-right">{v.mileage != null ? v.mileage.toLocaleString('pt-BR') : '—'}</Td>
                    {seeCosts && <Td className="tabular text-right">{formatCents(v.acquisitionCents)}</Td>}
                    <Td className="tabular text-right">{formatCents(v.fipeValueCents)}</Td>
                    <Td className="tabular text-right font-medium">{formatCents(v.listPriceCents)}</Td>
                    <Td className="text-muted">{formatDate(v.entryDate)}</Td>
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

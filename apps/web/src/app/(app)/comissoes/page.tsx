'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Coins } from 'lucide-react';
import { COMMISSION_STATUS_LABELS, COMMISSION_TYPE_LABELS, PERMISSIONS, formatBps, formatCents } from '@lojist/shared';
import { api, errorMessage } from '@/lib/api';
import { useApi, qs } from '@/lib/hooks';
import { useAuth } from '@/lib/auth';
import type { Paged } from '@/lib/types';
import { Badge, Button, Card, EmptyState, Notice, PageHeader, Select, Spinner, Stat, Table, Td, Th } from '@/components/ui';
import { Pagination, formatDate, formatDay } from '@/components/domain';

interface Row {
  id: string; userId: string; userName: string; type: keyof typeof COMMISSION_TYPE_LABELS; valueBps: number | null; valueCents: number | null;
  baseCents: number; amountCents: number; status: 'PENDING' | 'PAID' | 'CANCELED'; paidAt: string | null; createdAt: string;
  sale: { id: string; number: number; priceCents: number; completedAt: string | null; vehicle: { brand: string; model: string; plate: string | null } };
  financialEntry: { id: string; dueDate: string; status: string } | null;
}

export default function CommissionsPage() {
  const { can } = useAuth();
  const seeAll = can(PERMISSIONS.COMMISSIONS_VIEW_ALL);
  const canPay = can(PERMISSIONS.FINANCE_MANAGE);
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const { data, error, reload } = useApi<Paged<Row> & { totals: { pendingCents: number; paidCents: number } }>(`/commissions${qs({ status, page })}`);
  const [actionError, setActionError] = useState<string | null>(null);

  async function pay(c: Row) {
    if (!c.financialEntry || !confirm(`Registrar pagamento de ${formatCents(c.amountCents)} para ${c.userName}?`)) return;
    setActionError(null);
    try {
      await api(`/finance/entries/${c.financialEntry.id}/pay`, { method: 'POST', json: { paymentMethod: 'PIX' } });
      reload();
    } catch (err) {
      setActionError(errorMessage(err));
    }
  }

  return (
    <>
      <PageHeader title={seeAll ? 'Comissões' : 'Minhas comissões'} description="Calculadas automaticamente na conclusão de cada venda, conforme a regra da loja." actions={can(PERMISSIONS.COMMISSIONS_MANAGE) && <Link href="/configuracoes/comissoes"><Button variant="secondary">Regras de comissão</Button></Link>} />
      <div className="mb-6 grid gap-4 sm:grid-cols-2">
        <Stat label="A pagar" value={formatCents(data?.totals.pendingCents ?? 0)} />
        <Stat label="Pagas" value={formatCents(data?.totals.paidCents ?? 0)} />
      </div>
      <Card>
        <div className="border-b border-border p-4">
          <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="sm:max-w-48">
            <option value="">Todas</option>
            <option value="PENDING">A pagar</option>
            <option value="PAID">Pagas</option>
            <option value="CANCELED">Canceladas</option>
          </Select>
        </div>
        {(error || actionError) && <div className="p-4"><Notice tone="bad">{error ?? actionError}</Notice></div>}
        {!data ? <div className="grid place-items-center py-16"><Spinner /></div> : data.items.length === 0 ? (
          <EmptyState icon={<Coins className="size-8" />} title="Nenhuma comissão" description="As comissões aparecem aqui quando uma venda é concluída." />
        ) : (
          <>
            <ul className="divide-y divide-border md:hidden">
              {data.items.map((c) => (
                <li key={c.id} className="px-4 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium">Venda #{c.sale.number} · {c.sale.vehicle.brand} {c.sale.vehicle.model}</p>
                    <span className="tabular text-sm font-semibold">{formatCents(c.amountCents)}</span>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-xs text-muted">
                    <span>{seeAll && `${c.userName} · `}{formatDate(c.sale.completedAt)}</span>
                    <Badge tone={c.status === 'PAID' ? 'ok' : c.status === 'PENDING' ? 'warn' : 'neutral'}>{COMMISSION_STATUS_LABELS[c.status]}</Badge>
                  </div>
                </li>
              ))}
            </ul>
            <div className="hidden md:block">
              <Table>
                <thead><tr>{seeAll && <Th>Vendedor</Th>}<Th>Venda</Th><Th>Regra</Th><Th className="text-right">Base</Th><Th className="text-right">Comissão</Th><Th>Previsão / pagamento</Th><Th>Situação</Th><Th /></tr></thead>
                <tbody>
                  {data.items.map((c) => (
                    <tr key={c.id}>
                      {seeAll && <Td className="font-medium">{c.userName}</Td>}
                      <Td><Link href={`/vendas/${c.sale.id}`} className="text-brand">#{c.sale.number}</Link> <span className="text-muted">{c.sale.vehicle.brand} {c.sale.vehicle.model}</span></Td>
                      <Td className="text-muted">{c.type === 'FIXED' ? 'Valor fixo' : `${formatBps(c.valueBps)} ${c.type === 'PERCENT_PRICE' ? 'do preço' : 'do lucro'}`}</Td>
                      <Td className="tabular text-right">{formatCents(c.baseCents)}</Td>
                      <Td className="tabular text-right font-semibold">{formatCents(c.amountCents)}</Td>
                      <Td className="text-muted">{c.paidAt ? `Pago em ${formatDate(c.paidAt)}` : c.financialEntry ? formatDay(c.financialEntry.dueDate) : '—'}</Td>
                      <Td><Badge tone={c.status === 'PAID' ? 'ok' : c.status === 'PENDING' ? 'warn' : 'neutral'}>{COMMISSION_STATUS_LABELS[c.status]}</Badge></Td>
                      <Td className="text-right">{canPay && c.status === 'PENDING' && <Button size="sm" variant="secondary" onClick={() => pay(c)}>Pagar</Button>}</Td>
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

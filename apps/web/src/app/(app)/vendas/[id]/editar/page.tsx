'use client';

import { use } from 'react';
import { useApi } from '@/lib/hooks';
import type { Sale } from '@/lib/types';
import { Notice, PageHeader, Spinner } from '@/components/ui';
import { SaleForm } from '@/components/sale-form';

export default function EditSalePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data, error } = useApi<Sale>(`/sales/${id}`);
  if (error) return <Notice tone="bad">{error}</Notice>;
  if (!data) return <div className="grid place-items-center py-20"><Spinner /></div>;
  if (data.status !== 'PROPOSAL') return <Notice tone="warn">Somente propostas podem ser alteradas.</Notice>;
  return (
    <>
      <PageHeader title={`Editar proposta #${data.number}`} />
      <SaleForm existing={data} />
    </>
  );
}

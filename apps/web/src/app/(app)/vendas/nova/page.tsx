'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { PageHeader, Spinner } from '@/components/ui';
import { SaleForm } from '@/components/sale-form';

function NewSale() {
  const params = useSearchParams();
  return <SaleForm initialVehicleId={params.get('vehicleId')} leadId={params.get('leadId')} />;
}

export default function NewSalePage() {
  return (
    <>
      <PageHeader title="Nova venda" description="Monte a proposta: veículo, cliente e formas de pagamento, incluindo veículo na troca." />
      <Suspense fallback={<Spinner />}><NewSale /></Suspense>
    </>
  );
}

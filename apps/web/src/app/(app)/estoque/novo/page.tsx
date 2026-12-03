'use client';

import { useRouter } from 'next/navigation';
import { PageHeader } from '@/components/ui';
import { VehicleForm } from '@/components/vehicle-form';

export default function NewVehiclePage() {
  const router = useRouter();
  return (
    <>
      <PageHeader title="Cadastrar veículo" description="Para veículos comprados após avaliação, prefira converter a avaliação: os dados são aproveitados." />
      <VehicleForm onSaved={(v) => router.push(`/estoque/${v.id}`)} onCancel={() => router.back()} />
    </>
  );
}

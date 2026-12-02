'use client';

import { use } from 'react';
import { useApi } from '@/lib/hooks';
import type { Evaluation } from '@/lib/types';
import { Notice, PageHeader, Spinner } from '@/components/ui';
import { EvaluationForm } from '@/components/evaluation-form';

export default function EditEvaluationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data, error } = useApi<Evaluation>(`/evaluations/${id}`);
  if (error) return <Notice tone="bad">{error}</Notice>;
  if (!data) return <div className="grid place-items-center py-20"><Spinner /></div>;
  return (
    <>
      <PageHeader title="Atualizar avaliação" description={`A política aplicada continua sendo a vigente na criação (v${data.policyVersion ?? '—'}).`} />
      <EvaluationForm existing={data} />
    </>
  );
}

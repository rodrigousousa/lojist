'use client';

import { PageHeader } from '@/components/ui';
import { EvaluationForm } from '@/components/evaluation-form';

export default function NewEvaluationPage() {
  return (
    <>
      <PageHeader title="Nova avaliação" description="Identifique o veículo, consulte a FIPE e verifique se a compra atende à política da loja." />
      <EvaluationForm />
    </>
  );
}

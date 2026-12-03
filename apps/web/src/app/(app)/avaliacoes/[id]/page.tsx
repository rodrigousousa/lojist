'use client';

import Link from 'next/link';
import { use, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Car, Pencil } from 'lucide-react';
import { FUEL_LABELS, PERMISSIONS, TRANSMISSION_LABELS, VEHICLE_STATUSES, VEHICLE_STATUS_LABELS, formatCents, formatPlate, type FuelType, type Transmission, type VehicleStatus } from '@lojist/shared';
import { api, errorMessage } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { useAuth } from '@/lib/auth';
import type { Evaluation } from '@/lib/types';
import { Button, Card, CardHeader, Field, Notice, PageHeader, Select, Spinner } from '@/components/ui';
import { MoneyInput, ResultBadge, SourceBadge, formatDate, policyLabel, vehicleTitle } from '@/components/domain';
import { EvaluationResultPanel } from '@/components/evaluation-result';
import { PayableFields, defaultPayable, payablePayload } from '@/components/payable-fields';

function Item({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 text-sm">{value || '—'}</dd>
    </div>
  );
}

export default function EvaluationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: e, error } = useApi<Evaluation>(`/evaluations/${id}`);
  const { can } = useAuth();

  if (error) return <Notice tone="bad">{error}</Notice>;
  if (!e) return <div className="grid place-items-center py-20"><Spinner /></div>;

  const policy = e.policyMarginType ? { marginType: e.policyMarginType, minDiscountCents: e.policyMinDiscountCents, minDiscountBps: e.policyMinDiscountBps, version: e.policyVersion } : null;

  return (
    <>
      <Link href="/avaliacoes" className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-fg"><ArrowLeft className="size-4" /> Avaliações</Link>
      <PageHeader
        title={`${vehicleTitle(e)}${e.yearModel ? ` ${e.yearModel}` : ''}`}
        description={
          <span className="flex flex-wrap items-center gap-2">
            {e.plate && <span className="rounded border border-border px-1.5 font-mono text-xs">{formatPlate(e.plate)}</span>}
            <ResultBadge result={e.result} />
            <span>Avaliado por {e.userName} em {formatDate(e.createdAt, true)}</span>
          </span>
        }
        actions={!e.vehicleId && <Link href={`/avaliacoes/${e.id}/editar`}><Button variant="secondary"><Pencil className="size-4" /> Atualizar negociação</Button></Link>}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-6">
          <Card>
            <CardHeader title="Dados do veículo" action={<SourceBadge source={e.vehicleDataSource} />} />
            <dl className="grid gap-4 p-5 sm:grid-cols-3">
              <Item label="Marca" value={e.brand} />
              <Item label="Modelo" value={e.model} />
              <Item label="Versão" value={e.version} />
              <Item label="Ano fabricação / modelo" value={[e.yearManufacture, e.yearModel].filter(Boolean).join(' / ')} />
              <Item label="Quilometragem" value={e.mileage != null ? `${e.mileage.toLocaleString('pt-BR')} km` : null} />
              <Item label="Motorização" value={e.engine} />
              <Item label="Combustível" value={e.fuel ? FUEL_LABELS[e.fuel as FuelType] : null} />
              <Item label="Câmbio" value={e.transmission ? TRANSMISSION_LABELS[e.transmission as Transmission] : null} />
              <Item label="Cor" value={e.color} />
            </dl>
          </Card>

          <Card>
            <CardHeader title="Tabela FIPE" action={<SourceBadge source={e.fipeSource} />} />
            <dl className="grid gap-4 p-5 sm:grid-cols-3">
              <Item label="Código FIPE" value={e.fipeCode && <span className="font-mono">{e.fipeCode}</span>} />
              <Item label="Marca / modelo" value={[e.fipeBrand, e.fipeModel].filter(Boolean).join(' · ')} />
              <Item label="Ano-modelo" value={e.fipeYearModel} />
              <Item label="Combustível" value={e.fipeFuel} />
              <Item label="Valor FIPE" value={<span className="tabular font-semibold">{formatCents(e.fipeValueCents)}</span>} />
              <Item label="Mês de referência" value={e.fipeReferenceMonth} />
            </dl>
          </Card>

          <Card>
            <CardHeader title="Política aplicada" description="Regra vigente no momento da avaliação, preservada mesmo que a política mude depois." />
            <dl className="grid gap-4 p-5 sm:grid-cols-3">
              <Item label="Versão" value={e.policyVersion ? `v${e.policyVersion}` : 'Nenhuma política configurada'} />
              <Item label="Regra" value={policyLabel(policy)} />
              <Item label="Preço máximo" value={<span className="tabular">{formatCents(e.maxPurchasePriceCents)}</span>} />
            </dl>
            {e.sellerName && <div className="border-t border-border px-5 py-4 text-sm"><p className="text-xs text-muted">Vendedor do veículo</p><p className="mt-1">{e.sellerName}{e.sellerPhone && ` · ${e.sellerPhone}`}{e.sellerDocument && ` · ${e.sellerDocument}`}</p></div>}
            {e.notes && <div className="border-t border-border px-5 py-4 text-sm"><p className="text-xs text-muted">Observações</p><p className="mt-1 whitespace-pre-wrap">{e.notes}</p></div>}
          </Card>
        </div>

        <div className="space-y-4 lg:sticky lg:top-8 lg:self-start">
          <EvaluationResultPanel outcome={e.outcome} fipeValueCents={e.fipeValueCents} policy={policy} />
          {e.vehicleId ? (
            <Notice tone="ok" title="Veículo no estoque" action={<Link href={`/estoque/${e.vehicleId}`}><Button size="sm" variant="secondary">Abrir</Button></Link>}>
              Esta avaliação foi convertida em cadastro de estoque.
            </Notice>
          ) : can(PERMISSIONS.INVENTORY_MANAGE) && e.result !== 'PENDING' ? (
            <ConvertCard evaluation={e} canAuthorizeOutside={can(PERMISSIONS.POLICY_MANAGE)} />
          ) : null}
        </div>
      </div>
    </>
  );
}

function ConvertCard({ evaluation: e, canAuthorizeOutside }: { evaluation: Evaluation; canAuthorizeOutside: boolean }) {
  const router = useRouter();
  const { session } = useAuth();
  const branches = session?.branches ?? [];
  const [branchId, setBranchId] = useState(e.branchId ?? branches[0]?.id ?? '');
  const [acquisition, setAcquisition] = useState<number | null>(e.negotiatedPriceCents ?? e.askingPriceCents);
  const [listPrice, setListPrice] = useState<number | null>(null);
  const [status, setStatus] = useState<VehicleStatus>('PREPARING');
  const [payable, setPayable] = useState(defaultPayable(e.sellerName ?? ''));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const outside = e.result === 'OUTSIDE_POLICY';

  if (outside && !canAuthorizeOutside) {
    return <Notice tone="warn" title="Compra fora da política">Somente o Administrador pode autorizar a entrada deste veículo no estoque.</Notice>;
  }

  async function convert() {
    setSaving(true);
    setError(null);
    try {
      const v = await api<{ id: string }>(`/evaluations/${e.id}/convert`, { method: 'POST', json: { branchId, acquisitionCents: acquisition, listPriceCents: listPrice, status, payable: payablePayload(payable) } });
      router.push(`/estoque/${v.id}`);
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader title="Cadastrar no estoque" description="Os dados da avaliação são aproveitados automaticamente." />
      <div className="space-y-4 p-5">
        {outside && <Notice tone="warn">Esta compra está <strong>fora da política</strong>. Ao continuar, você autoriza a exceção, que ficará registrada na auditoria.</Notice>}
        {error && <Notice tone="bad">{error}</Notice>}
        <Field label="Filial">
          <Select value={branchId} onChange={(ev) => setBranchId(ev.target.value)}>
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </Select>
        </Field>
        <Field label="Valor de aquisição"><MoneyInput value={acquisition} onChange={setAcquisition} /></Field>
        <Field label="Preço anunciado (opcional)"><MoneyInput value={listPrice} onChange={setListPrice} /></Field>
        <Field label="Status inicial">
          <Select value={status} onChange={(ev) => setStatus(ev.target.value as VehicleStatus)}>
            {VEHICLE_STATUSES.filter((s) => s !== 'SOLD' && s !== 'WRITTEN_OFF').map((s) => <option key={s} value={s}>{VEHICLE_STATUS_LABELS[s]}</option>)}
          </Select>
        </Field>
        <PayableFields value={payable} onChange={setPayable} />
        <Button className="w-full" onClick={convert} loading={saving} variant={outside ? 'danger' : 'primary'}>
          <Car className="size-4" /> {outside ? 'Autorizar e cadastrar' : 'Cadastrar no estoque'}
        </Button>
      </div>
    </Card>
  );
}

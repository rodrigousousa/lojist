'use client';

import { useState } from 'react';
import { FUEL_LABELS, FUEL_TYPES, PERMISSIONS, TRANSMISSIONS, TRANSMISSION_LABELS, VEHICLE_STATUSES, VEHICLE_STATUS_LABELS, normalizePlate, formatPlate, type FuelType, type Transmission, type VehicleStatus } from '@lojist/shared';
import { api, ApiError, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { Vehicle } from '@/lib/types';
import { Button, Card, CardHeader, Field, Input, Notice, Select, Textarea } from './ui';
import { MoneyInput } from './domain';
import { PayableFields, defaultPayable, payablePayload } from './payable-fields';

const int = (s: string) => (s.trim() ? Number(s.replace(/\D/g, '')) || null : null);

export function VehicleForm({ existing, onSaved, onCancel }: { existing?: Vehicle; onSaved: (v: Vehicle) => void; onCancel?: () => void }) {
  const { session, can } = useAuth();
  const seeCosts = can(PERMISSIONS.INVENTORY_VIEW_COSTS);
  const [f, setF] = useState({
    branchId: existing?.branchId ?? session?.branches[0]?.id ?? '',
    plate: existing?.plate ?? '',
    brand: existing?.brand ?? '',
    model: existing?.model ?? '',
    version: existing?.version ?? '',
    yearManufacture: existing?.yearManufacture?.toString() ?? '',
    yearModel: existing?.yearModel?.toString() ?? '',
    mileage: existing?.mileage?.toString() ?? '',
    color: existing?.color ?? '',
    fuel: (existing?.fuel as FuelType) ?? '',
    transmission: (existing?.transmission as Transmission) ?? '',
    engine: existing?.engine ?? '',
    vin: existing?.vin ?? '',
    renavam: existing?.renavam ?? '',
    status: (existing?.status ?? 'AVAILABLE') as VehicleStatus,
    notes: existing?.notes ?? '',
    fipeCode: existing?.fipeCode ?? '',
    fipeReferenceMonth: existing?.fipeReferenceMonth ?? '',
  });
  const [acquisition, setAcquisition] = useState<number | null>(existing?.acquisitionCents ?? null);
  const [fipeValue, setFipeValue] = useState<number | null>(existing?.fipeValueCents ?? null);
  const [listPrice, setListPrice] = useState<number | null>(existing?.listPriceCents ?? null);
  const [payable, setPayable] = useState({ ...defaultPayable(), enabled: false });
  const [error, setError] = useState<ApiError | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));

  async function save() {
    setSaving(true);
    setError(null);
    const payload: Record<string, unknown> = {
      plate: f.plate ? normalizePlate(f.plate) : null,
      brand: f.brand, model: f.model, version: f.version,
      yearManufacture: int(f.yearManufacture), yearModel: int(f.yearModel), mileage: int(f.mileage),
      color: f.color, fuel: f.fuel || null, transmission: f.transmission || null, engine: f.engine,
      vin: f.vin, renavam: f.renavam, status: f.status, notes: f.notes,
      fipeValueCents: fipeValue, fipeCode: f.fipeCode, fipeReferenceMonth: f.fipeReferenceMonth,
      listPriceCents: listPrice,
    };
    if (seeCosts) payload.acquisitionCents = acquisition;
    try {
      const v = existing
        ? await api<Vehicle>(`/vehicles/${existing.id}`, { method: 'PATCH', json: payload })
        : await api<Vehicle>('/vehicles', { method: 'POST', json: { ...payload, branchId: f.branchId, payable: seeCosts && acquisition ? payablePayload(payable) : null } });
      onSaved(v);
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(0, errorMessage(err)));
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {error && <Notice tone="bad">{error.message}</Notice>}
      <Card>
        <CardHeader title="Identificação" />
        <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
          {!existing && (
            <Field label="Filial">
              <Select value={f.branchId} onChange={set('branchId')}>
                {session?.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </Select>
            </Field>
          )}
          <Field label="Placa"><Input value={formatPlate(f.plate)} onChange={(e) => setF((s) => ({ ...s, plate: normalizePlate(e.target.value).slice(0, 7) }))} className="font-mono uppercase" placeholder="ABC1D23" /></Field>
          <Field label="Marca *" error={error?.fieldError('brand')}><Input value={f.brand} onChange={set('brand')} /></Field>
          <Field label="Modelo *" error={error?.fieldError('model')}><Input value={f.model} onChange={set('model')} /></Field>
          <Field label="Versão"><Input value={f.version} onChange={set('version')} /></Field>
          <Field label="Ano fabricação"><Input inputMode="numeric" maxLength={4} value={f.yearManufacture} onChange={set('yearManufacture')} /></Field>
          <Field label="Ano-modelo"><Input inputMode="numeric" maxLength={4} value={f.yearModel} onChange={set('yearModel')} /></Field>
          <Field label="Quilometragem"><Input inputMode="numeric" value={f.mileage} onChange={set('mileage')} /></Field>
          <Field label="Cor"><Input value={f.color} onChange={set('color')} /></Field>
          <Field label="Motorização"><Input value={f.engine} onChange={set('engine')} /></Field>
          <Field label="Combustível">
            <Select value={f.fuel} onChange={set('fuel')}>
              <option value="">—</option>
              {FUEL_TYPES.map((x) => <option key={x} value={x}>{FUEL_LABELS[x]}</option>)}
            </Select>
          </Field>
          <Field label="Câmbio">
            <Select value={f.transmission} onChange={set('transmission')}>
              <option value="">—</option>
              {TRANSMISSIONS.map((x) => <option key={x} value={x}>{TRANSMISSION_LABELS[x]}</option>)}
            </Select>
          </Field>
          <Field label="Chassi"><Input value={f.vin} onChange={set('vin')} className="font-mono uppercase" /></Field>
          <Field label="Renavam"><Input value={f.renavam} onChange={set('renavam')} className="font-mono" /></Field>
        </div>
      </Card>
      <Card>
        <CardHeader title="Valores e situação" />
        <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
          {seeCosts && <Field label="Valor de aquisição"><MoneyInput value={acquisition} onChange={setAcquisition} /></Field>}
          <Field label="Preço anunciado"><MoneyInput value={listPrice} onChange={setListPrice} /></Field>
          <Field label="Status">
            <Select value={f.status} onChange={set('status')}>
              {VEHICLE_STATUSES.map((s) => <option key={s} value={s}>{VEHICLE_STATUS_LABELS[s]}</option>)}
            </Select>
          </Field>
          <Field label="Valor FIPE de referência"><MoneyInput value={fipeValue} onChange={setFipeValue} /></Field>
          <Field label="Código FIPE"><Input value={f.fipeCode} onChange={set('fipeCode')} className="font-mono" /></Field>
          <Field label="Referência FIPE"><Input value={f.fipeReferenceMonth} onChange={set('fipeReferenceMonth')} placeholder="ex.: dezembro de 2026" /></Field>
          <Field label="Observações" className="sm:col-span-2 lg:col-span-3"><Textarea value={f.notes} onChange={set('notes')} /></Field>
          {!existing && seeCosts && !!acquisition && <div className="sm:col-span-2 lg:col-span-3"><PayableFields value={payable} onChange={setPayable} /></div>}
        </div>
      </Card>
      <div className="flex gap-2">
        <Button onClick={save} loading={saving}>{existing ? 'Salvar alterações' : 'Cadastrar veículo'}</Button>
        {onCancel && <Button variant="secondary" onClick={onCancel}>Cancelar</Button>}
      </div>
    </div>
  );
}

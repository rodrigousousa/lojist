'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search, Info, RotateCcw, Camera, CheckCircle2, XCircle, CircleDashed } from 'lucide-react';
import {
  FUEL_LABELS,
  FUEL_TYPES,
  TRANSMISSIONS,
  TRANSMISSION_LABELS,
  VEHICLE_TYPES,
  VEHICLE_TYPE_LABELS,
  evaluatePurchase,
  formatPlate,
  isValidPlate,
  normalizePlate,
  type FuelType,
  type PolicyRule,
  type Transmission,
  type VehicleType,
} from '@lojist/shared';
import { api, ApiError, errorMessage } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { useAuth } from '@/lib/auth';
import type { Evaluation, Policy } from '@/lib/types';
import { Badge, Button, Card, CardHeader, Field, Input, Notice, Select, Spinner, Textarea } from './ui';
import { MoneyInput, SourceBadge } from './domain';
import { EvaluationResultPanel } from './evaluation-result';
import { PlateScanner } from './plate-scanner';
import { formatCents } from '@lojist/shared';

interface Opt {
  code: string;
  name: string;
}
interface FipePrice {
  fipeCode: string;
  brand: string;
  model: string;
  yearModel: string;
  fuel: string;
  valueCents: number;
  referenceMonth: string;
}
interface IntegrationStatus {
  fipe: { provider: string; configured: boolean };
  plate: { provider: string; configured: boolean };
}

interface VehicleData {
  brand: string;
  model: string;
  version: string;
  yearManufacture: string;
  yearModel: string;
  engine: string;
  fuel: FuelType | '';
  transmission: Transmission | '';
  color: string;
  mileage: string;
}

interface FipeState {
  vehicleType: VehicleType;
  fipeCode: string;
  fipeBrand: string;
  fipeModel: string;
  fipeYearModel: string;
  fipeFuel: string;
  fipeValueCents: number | null;
  fipeReferenceMonth: string;
  fipeSource: 'PROVIDER' | 'MANUAL' | null;
}

const emptyVehicle: VehicleData = { brand: '', model: '', version: '', yearManufacture: '', yearModel: '', engine: '', fuel: '', transmission: '', color: '', mileage: '' };
const emptyFipe: FipeState = { vehicleType: 'cars', fipeCode: '', fipeBrand: '', fipeModel: '', fipeYearModel: '', fipeFuel: '', fipeValueCents: null, fipeReferenceMonth: '', fipeSource: null };

const int = (s: string) => (s.trim() ? Number(s.replace(/\D/g, '')) || null : null);

function fromEvaluation(e: Evaluation) {
  return {
    plate: e.plate ?? '',
    vehicle: {
      brand: e.brand ?? '', model: e.model ?? '', version: e.version ?? '',
      yearManufacture: e.yearManufacture?.toString() ?? '', yearModel: e.yearModel?.toString() ?? '',
      engine: e.engine ?? '', fuel: (e.fuel as FuelType) ?? '', transmission: (e.transmission as Transmission) ?? '',
      color: e.color ?? '', mileage: e.mileage?.toString() ?? '',
    },
    fipe: {
      vehicleType: (e.vehicleType as VehicleType) ?? 'cars', fipeCode: e.fipeCode ?? '', fipeBrand: e.fipeBrand ?? '',
      fipeModel: e.fipeModel ?? '', fipeYearModel: e.fipeYearModel ?? '', fipeFuel: e.fipeFuel ?? '',
      fipeValueCents: e.fipeValueCents, fipeReferenceMonth: e.fipeReferenceMonth ?? '', fipeSource: e.fipeSource,
    },
  };
}

export function EvaluationForm({ existing }: { existing?: Evaluation }) {
  const router = useRouter();
  const { session } = useAuth();
  const status = useApi<IntegrationStatus>('/integrations/status');
  const policyRes = useApi<{ policy: Policy | null }>(existing ? null : '/purchase-policy');

  const initial = existing ? fromEvaluation(existing) : null;
  const [plate, setPlate] = useState(initial?.plate ?? '');
  const [plateLookupId, setPlateLookupId] = useState<string | null>(null);
  const [vehicleSource, setVehicleSource] = useState<'PROVIDER' | 'MANUAL'>(existing?.vehicleDataSource ?? 'MANUAL');
  const [vehicle, setVehicle] = useState<VehicleData>(initial?.vehicle ?? emptyVehicle);
  const [fipe, setFipe] = useState<FipeState>(initial?.fipe ?? emptyFipe);
  const [asking, setAsking] = useState<number | null>(existing?.askingPriceCents ?? null);
  const [negotiated, setNegotiated] = useState<number | null>(existing?.negotiatedPriceCents ?? null);
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [seller, setSeller] = useState({ name: existing?.sellerName ?? '', phone: existing?.sellerPhone ?? '', document: existing?.sellerDocument ?? '' });
  const [scanning, setScanning] = useState(false);
  const [branchId, setBranchId] = useState(existing?.branchId ?? (session?.branches.length === 1 ? session.branches[0].id : ''));

  const [plateMsg, setPlateMsg] = useState<{ tone: 'warn' | 'ok' | 'bad'; text: string } | null>(null);
  const [lookingUp, setLookingUp] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [fipeMode, setFipeMode] = useState<'search' | 'manual'>(existing?.fipeSource === 'MANUAL' ? 'manual' : 'search');

  useEffect(() => {
    if (status.data && !status.data.fipe.configured) setFipeMode('manual');
  }, [status.data]);

  // Política aplicada: a gravada na avaliação (edição) ou a vigente (nova).
  const policy: (PolicyRule & { version?: number | null }) | null = existing
    ? existing.policyMarginType
      ? { marginType: existing.policyMarginType, minDiscountCents: existing.policyMinDiscountCents, minDiscountBps: existing.policyMinDiscountBps, version: existing.policyVersion }
      : null
    : policyRes.data?.policy ?? null;

  const outcome = useMemo(
    () => evaluatePurchase({ fipeValueCents: fipe.fipeValueCents, askingPriceCents: asking, negotiatedPriceCents: negotiated, policy }),
    [fipe.fipeValueCents, asking, negotiated, policy],
  );

  async function lookupPlate(value: string = plate) {
    const plate = value;
    setPlateMsg(null);
    if (!isValidPlate(plate)) {
      setPlateMsg({ tone: 'bad', text: 'Placa inválida. Use o padrão ABC1234 ou ABC1D23.' });
      return;
    }
    setLookingUp(true);
    try {
      const res = await api<{ lookupId: string; found: boolean; data: Record<string, any> | null }>('/integrations/plate/lookup', { method: 'POST', json: { plate } });
      setPlateLookupId(res.lookupId);
      if (!res.found || !res.data) {
        setPlateMsg({ tone: 'warn', text: 'A consulta não encontrou dados para esta placa. Preencha manualmente.' });
        return;
      }
      const d = res.data;
      setVehicle((v) => ({
        ...v,
        brand: d.brand ?? v.brand, model: d.model ?? v.model, version: d.version ?? v.version,
        yearManufacture: d.yearManufacture?.toString() ?? v.yearManufacture, yearModel: d.yearModel?.toString() ?? v.yearModel,
        engine: d.engine ?? v.engine, fuel: d.fuel ?? v.fuel, transmission: d.transmission ?? v.transmission, color: d.color ?? v.color,
      }));
      setVehicleSource('PROVIDER');
      const missing = ['brand', 'model', 'yearModel'].filter((k) => !d[k]);
      setPlateMsg(missing.length ? { tone: 'warn', text: 'Dados parciais retornados. Confira e complete as informações.' } : { tone: 'ok', text: 'Dados preenchidos pela consulta. Confira antes de salvar.' });
    } catch (err) {
      setPlateMsg({ tone: 'warn', text: errorMessage(err) });
    } finally {
      setLookingUp(false);
    }
  }

  function setV<K extends keyof VehicleData>(k: K, value: VehicleData[K]) {
    setVehicle((v) => ({ ...v, [k]: value }));
  }

  async function save() {
    setSaving(true);
    setError(null);
    const payload = {
      plate: plate ? normalizePlate(plate) : null,
      branchId: branchId || null,
      plateLookupId,
      vehicleDataSource: vehicleSource,
      vehicle: {
        brand: vehicle.brand, model: vehicle.model, version: vehicle.version,
        yearManufacture: int(vehicle.yearManufacture), yearModel: int(vehicle.yearModel),
        engine: vehicle.engine, fuel: vehicle.fuel || null, transmission: vehicle.transmission || null,
        color: vehicle.color, mileage: int(vehicle.mileage),
      },
      fipe: { ...fipe, fipeSource: fipe.fipeValueCents ? (fipe.fipeSource ?? 'MANUAL') : null },
      askingPriceCents: asking,
      negotiatedPriceCents: negotiated,
      seller,
      notes,
    };
    try {
      const saved = existing
        ? await api<Evaluation>(`/evaluations/${existing.id}`, { method: 'PUT', json: payload })
        : await api<Evaluation>('/evaluations', { method: 'POST', json: payload });
      router.push(`/avaliacoes/${saved.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(0, errorMessage(err)));
      setSaving(false);
    }
  }

  const plateConfigured = status.data?.plate.configured;

  return (
    <div className="grid grid-cols-1 gap-6 pb-24 lg:grid-cols-[minmax(0,1fr)_380px] lg:pb-0">
      {scanning && (
        <PlateScanner
          onClose={() => setScanning(false)}
          onResult={(p) => {
            setScanning(false);
            setPlate(p);
            setPlateMsg({ tone: 'ok', text: `Placa ${formatPlate(p)} lida pela câmera.` });
            if (plateConfigured) lookupPlate(p);
          }}
        />
      )}
      <MobileResultBar outcome={outcome} onSave={save} saving={saving} />
      <div className="space-y-6">
        {/* 1. Placa */}
        <Card>
          <CardHeader title="1. Identificação" description="Digite a placa para consultar os dados do veículo." />
          <div className="space-y-4 p-5">
            <Button type="button" className="h-14 w-full text-base sm:hidden" onClick={() => setScanning(true)}>
              <Camera className="size-5" /> Fotografar placa
            </Button>
            <div className="flex gap-2">
              <Input
                aria-label="Placa"
                value={formatPlate(plate)}
                onChange={(e) => setPlate(normalizePlate(e.target.value).slice(0, 7))}
                placeholder="ou digite: ABC1D23"
                className="h-12 min-w-0 flex-1 text-center font-mono text-lg tracking-[0.2em] uppercase sm:max-w-56 sm:flex-none"
                onKeyDown={(e) => e.key === 'Enter' && plateConfigured && lookupPlate()}
              />
              <Button type="button" variant="secondary" className="hidden h-12 sm:inline-flex" onClick={() => setScanning(true)} title="Ler placa pela câmera">
                <Camera className="size-4" /> Câmera
              </Button>
              <Button type="button" variant="secondary" className="h-12" onClick={() => lookupPlate()} loading={lookingUp} disabled={!plate || plateConfigured === false}>
                <Search className="size-4" /> <span className="hidden sm:inline">Consultar</span>
              </Button>
            </div>
            {plateConfigured === false && !plateMsg && (
              <Notice tone="neutral" title="Consulta automática por placa ainda não habilitada">
                Preencha os dados do veículo manualmente. A consulta será ativada quando o fornecedor de dados veiculares for contratado.
              </Notice>
            )}
            {plateMsg && <Notice tone={plateMsg.tone}>{plateMsg.text}</Notice>}
            {session && session.branches.length > 1 && (
              <Field label="Filial" className="max-w-xs">
                <Select value={branchId} onChange={(e) => setBranchId(e.target.value)}>
                  <option value="">Não definida</option>
                  {session.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </Select>
              </Field>
            )}
          </div>
        </Card>

        {/* 2. Dados do veículo */}
        <Card>
          <CardHeader title="2. Dados do veículo" description="Confira e corrija as informações quando necessário." action={<SourceBadge source={vehicleSource} />} />
          <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Marca"><Input value={vehicle.brand} onChange={(e) => setV('brand', e.target.value)} /></Field>
            <Field label="Modelo"><Input value={vehicle.model} onChange={(e) => setV('model', e.target.value)} /></Field>
            <Field label="Versão"><Input value={vehicle.version} onChange={(e) => setV('version', e.target.value)} /></Field>
            <Field label="Ano de fabricação"><Input inputMode="numeric" maxLength={4} value={vehicle.yearManufacture} onChange={(e) => setV('yearManufacture', e.target.value.replace(/\D/g, ''))} /></Field>
            <Field label="Ano-modelo"><Input inputMode="numeric" maxLength={4} value={vehicle.yearModel} onChange={(e) => setV('yearModel', e.target.value.replace(/\D/g, ''))} /></Field>
            <Field label="Quilometragem"><Input inputMode="numeric" value={vehicle.mileage} onChange={(e) => setV('mileage', e.target.value.replace(/\D/g, ''))} placeholder="km" /></Field>
            <Field label="Motorização"><Input value={vehicle.engine} onChange={(e) => setV('engine', e.target.value)} placeholder="ex.: 1.0 Turbo" /></Field>
            <Field label="Combustível">
              <Select value={vehicle.fuel} onChange={(e) => setV('fuel', e.target.value as FuelType)}>
                <option value="">—</option>
                {FUEL_TYPES.map((f) => <option key={f} value={f}>{FUEL_LABELS[f]}</option>)}
              </Select>
            </Field>
            <Field label="Câmbio">
              <Select value={vehicle.transmission} onChange={(e) => setV('transmission', e.target.value as Transmission)}>
                <option value="">—</option>
                {TRANSMISSIONS.map((t) => <option key={t} value={t}>{TRANSMISSION_LABELS[t]}</option>)}
              </Select>
            </Field>
            <Field label="Cor"><Input value={vehicle.color} onChange={(e) => setV('color', e.target.value)} /></Field>
          </div>
        </Card>

        {/* 3. FIPE */}
        <Card>
          <CardHeader
            title="3. Tabela FIPE"
            description="Selecione a versão correspondente ao veículo avaliado."
            action={<SourceBadge source={fipe.fipeValueCents ? fipe.fipeSource : null} />}
          />
          <div className="space-y-4 p-5">
            <div className="inline-flex rounded-lg border border-border p-0.5 text-sm">
              <button type="button" onClick={() => setFipeMode('search')} disabled={status.data?.fipe.configured === false} className={`rounded-md px-3 py-1.5 disabled:opacity-40 ${fipeMode === 'search' ? 'bg-surface-2 font-medium' : 'text-muted'}`}>Consultar tabela</button>
              <button type="button" onClick={() => setFipeMode('manual')} className={`rounded-md px-3 py-1.5 ${fipeMode === 'manual' ? 'bg-surface-2 font-medium' : 'text-muted'}`}>Informar manualmente</button>
            </div>

            {status.data?.fipe.configured === false && (
              <Notice tone="neutral">A consulta à tabela FIPE não está configurada. Informe o valor manualmente a partir de uma fonte oficial.</Notice>
            )}

            {fipeMode === 'search' ? (
              <FipeSearch
                vehicleType={fipe.vehicleType}
                onSelect={(p, type) => {
                  setFipe({ vehicleType: type, fipeCode: p.fipeCode, fipeBrand: p.brand, fipeModel: p.model, fipeYearModel: p.yearModel, fipeFuel: p.fuel, fipeValueCents: p.valueCents, fipeReferenceMonth: p.referenceMonth, fipeSource: 'PROVIDER' });
                }}
                onUnavailable={() => setFipeMode('manual')}
              />
            ) : (
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Valor FIPE">
                  <MoneyInput value={fipe.fipeValueCents} onChange={(c) => setFipe((f) => ({ ...f, fipeValueCents: c, fipeSource: 'MANUAL' }))} />
                </Field>
                <Field label="Mês de referência"><Input value={fipe.fipeReferenceMonth} onChange={(e) => setFipe((f) => ({ ...f, fipeReferenceMonth: e.target.value, fipeSource: 'MANUAL' }))} placeholder="ex.: dezembro de 2026" /></Field>
                <Field label="Código FIPE"><Input value={fipe.fipeCode} onChange={(e) => setFipe((f) => ({ ...f, fipeCode: e.target.value, fipeSource: 'MANUAL' }))} placeholder="000000-0" /></Field>
                <Field label="Modelo FIPE" className="sm:col-span-2"><Input value={fipe.fipeModel} onChange={(e) => setFipe((f) => ({ ...f, fipeModel: e.target.value, fipeSource: 'MANUAL' }))} /></Field>
                <Field label="Ano-modelo FIPE"><Input value={fipe.fipeYearModel} onChange={(e) => setFipe((f) => ({ ...f, fipeYearModel: e.target.value, fipeSource: 'MANUAL' }))} /></Field>
              </div>
            )}

            {fipe.fipeValueCents && fipe.fipeSource === 'PROVIDER' && (
              <div className="rounded-lg border border-border bg-surface-2 p-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium">{fipe.fipeBrand} · {fipe.fipeModel}</p>
                  <button type="button" onClick={() => setFipe({ ...emptyFipe, vehicleType: fipe.vehicleType })} className="inline-flex items-center gap-1 text-xs text-muted hover:text-fg">
                    <RotateCcw className="size-3" /> Trocar versão
                  </button>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div><dt className="text-xs text-muted">Código FIPE</dt><dd className="font-mono">{fipe.fipeCode}</dd></div>
                  <div><dt className="text-xs text-muted">Ano-modelo</dt><dd>{fipe.fipeYearModel}</dd></div>
                  <div><dt className="text-xs text-muted">Combustível</dt><dd>{fipe.fipeFuel}</dd></div>
                  <div><dt className="text-xs text-muted">Referência</dt><dd>{fipe.fipeReferenceMonth}</dd></div>
                </dl>
                {!vehicle.brand && !vehicle.model && (
                  <Button size="sm" variant="secondary" className="mt-3" type="button" onClick={() => setVehicle((v) => ({ ...v, brand: fipe.fipeBrand, model: fipe.fipeModel, yearModel: /^\d{4}$/.test(fipe.fipeYearModel) ? fipe.fipeYearModel : v.yearModel }))}>
                    Usar dados da FIPE no veículo
                  </Button>
                )}
              </div>
            )}
          </div>
        </Card>

        {/* 4. Preços */}
        <Card>
          <CardHeader title="4. Negociação" description="Informe o preço pedido pelo vendedor e, se houver, o valor negociado." />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Field label="Preço pedido pelo vendedor"><MoneyInput value={asking} onChange={setAsking} /></Field>
            <Field label="Valor negociado (opcional)" hint="Quando informado, define o resultado da avaliação."><MoneyInput value={negotiated} onChange={setNegotiated} /></Field>
            <Field label="Vendedor do veículo (de quem a loja compra)"><Input value={seller.name} onChange={(e) => setSeller((x) => ({ ...x, name: e.target.value }))} placeholder="Nome" /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Telefone"><Input inputMode="tel" value={seller.phone} onChange={(e) => setSeller((x) => ({ ...x, phone: e.target.value }))} /></Field>
              <Field label="CPF/CNPJ"><Input inputMode="numeric" value={seller.document} onChange={(e) => setSeller((x) => ({ ...x, document: e.target.value }))} /></Field>
            </div>
            <Field label="Observações" className="sm:col-span-2"><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Estado de conservação, documentação, condições da negociação…" /></Field>
          </div>
        </Card>
      </div>

      {/* Resultado */}
      <div className="lg:sticky lg:top-8 lg:self-start">
        <EvaluationResultPanel
          outcome={outcome}
          fipeValueCents={fipe.fipeValueCents}
          policy={policy}
          policyLoading={!existing && policyRes.loading}
        />
        {error && <div className="mt-4"><Notice tone="bad">{error.message}</Notice></div>}
        <div className="mt-4 flex gap-2">
          <Button className="flex-1" onClick={save} loading={saving}>{existing ? 'Salvar alterações' : 'Salvar avaliação'}</Button>
          <Button variant="secondary" onClick={() => router.back()}>Cancelar</Button>
        </div>
        <p className="mt-3 flex gap-2 text-xs text-muted">
          <Info className="mt-0.5 size-3.5 shrink-0" />
          O resultado indica apenas se o preço atende à política de compra definida pela sua empresa. Não é garantia de lucro nem recomendação de investimento.
        </p>
      </div>
    </div>
  );
}

function FipeSearch({ vehicleType, onSelect, onUnavailable }: { vehicleType: VehicleType; onSelect: (p: FipePrice, type: VehicleType) => void; onUnavailable: () => void }) {
  const [type, setType] = useState<VehicleType>(vehicleType);
  const [brands, setBrands] = useState<Opt[] | null>(null);
  const [models, setModels] = useState<Opt[] | null>(null);
  const [years, setYears] = useState<Opt[] | null>(null);
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [modelFilter, setModelFilter] = useState('');
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run<T>(what: string, fn: () => Promise<T>): Promise<T | null> {
    setLoading(what);
    setError(null);
    try {
      return await fn();
    } catch (err) {
      setError(errorMessage(err));
      return null;
    } finally {
      setLoading(null);
    }
  }

  useEffect(() => {
    setBrands(null); setModels(null); setYears(null); setBrand(''); setModel('');
    run('brands', () => api<Opt[]>(`/integrations/fipe/brands?type=${type}`)).then((b) => b && setBrands(b));
  }, [type]);

  async function pickBrand(code: string) {
    setBrand(code); setModel(''); setModels(null); setYears(null); setModelFilter('');
    if (!code) return;
    const res = await run('models', () => api<Opt[]>(`/integrations/fipe/brands/${code}/models?type=${type}`));
    if (res) setModels(res);
  }
  async function pickModel(code: string) {
    setModel(code); setYears(null);
    if (!code) return;
    const res = await run('years', () => api<Opt[]>(`/integrations/fipe/brands/${brand}/models/${code}/years?type=${type}`));
    if (res) setYears(res);
  }
  async function pickYear(code: string) {
    if (!code) return;
    const res = await run('price', () => api<FipePrice>(`/integrations/fipe/brands/${brand}/models/${model}/years/${code}?type=${type}`));
    if (res) onSelect(res, type);
  }

  const filteredModels = models?.filter((m) => m.name.toLowerCase().includes(modelFilter.toLowerCase()));

  return (
    <div className="space-y-4">
      {error && (
        <Notice tone="warn" action={<Button size="sm" variant="secondary" type="button" onClick={onUnavailable}>Informar manualmente</Button>}>{error}</Notice>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Tipo">
          <Select value={type} onChange={(e) => setType(e.target.value as VehicleType)}>
            {VEHICLE_TYPES.map((t) => <option key={t} value={t}>{VEHICLE_TYPE_LABELS[t]}</option>)}
          </Select>
        </Field>
        <Field label="Marca">
          <Select value={brand} onChange={(e) => pickBrand(e.target.value)} disabled={!brands}>
            <option value="">{loading === 'brands' ? 'Carregando…' : 'Selecione'}</option>
            {brands?.map((b) => <option key={b.code} value={b.code}>{b.name}</option>)}
          </Select>
        </Field>
        <Field label="Modelo / versão" className="sm:col-span-2">
          <div className="space-y-2">
            {models && models.length > 15 && <Input value={modelFilter} onChange={(e) => setModelFilter(e.target.value)} placeholder="Filtrar modelos…" />}
            <Select value={model} onChange={(e) => pickModel(e.target.value)} disabled={!models}>
              <option value="">{loading === 'models' ? 'Carregando…' : models ? `Selecione (${filteredModels?.length})` : 'Escolha a marca primeiro'}</option>
              {filteredModels?.map((m) => <option key={m.code} value={m.code}>{m.name}</option>)}
            </Select>
          </div>
        </Field>
        <Field label="Ano-modelo / combustível">
          <Select defaultValue="" onChange={(e) => pickYear(e.target.value)} disabled={!years}>
            <option value="">{loading === 'years' ? 'Carregando…' : 'Selecione'}</option>
            {years?.map((y) => <option key={y.code} value={y.code}>{y.name.startsWith('32000') ? y.name.replace('32000', 'Zero km') : y.name}</option>)}
          </Select>
        </Field>
        {loading === 'price' && <div className="flex items-end pb-2"><Spinner /> <span className="ml-2 text-sm text-muted">Consultando valor…</span></div>}
      </div>
      <p className="text-xs text-muted">Valores conforme tabela FIPE. <Badge>Confira a versão</Badge> antes de salvar: a placa nem sempre identifica a versão exata.</p>
    </div>
  );
}

/** Resultado sempre visível no celular, sem precisar rolar até o fim. */
function MobileResultBar({ outcome, onSave, saving }: { outcome: ReturnType<typeof evaluatePurchase>; onSave: () => void; saving: boolean }) {
  const cfg = {
    WITHIN_POLICY: { label: 'Dentro da política', icon: CheckCircle2, cls: 'bg-ok-soft text-ok' },
    OUTSIDE_POLICY: { label: 'Fora da política', icon: XCircle, cls: 'bg-bad-soft text-bad' },
    PENDING: { label: 'Aguardando dados', icon: CircleDashed, cls: 'bg-warn-soft text-warn' },
  }[outcome.result];
  const Icon = cfg.icon;
  const decisive = outcome.negotiated ?? outcome.asking;
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur lg:hidden">
      <div className="flex items-center gap-3">
        <div className={`flex min-w-0 flex-1 items-center gap-2 rounded-lg px-3 py-2 ${cfg.cls}`}>
          <Icon className="size-5 shrink-0" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{cfg.label}</p>
            <p className="tabular truncate text-xs opacity-90">
              Máx. {formatCents(outcome.maxPurchasePriceCents)}
              {decisive && decisive.remainingToNegotiateCents > 0 && ` · faltam ${formatCents(decisive.remainingToNegotiateCents)}`}
            </p>
          </div>
        </div>
        <Button onClick={onSave} loading={saving} className="h-12">Salvar</Button>
      </div>
    </div>
  );
}

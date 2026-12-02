'use client';

import { PAYMENT_METHOD_LABELS, type PaymentMethod } from '@lojist/shared';
import { Field, Input, Select } from './ui';
import { todayInput } from './domain';

export interface PayableState {
  enabled: boolean;
  dueDate: string;
  installments: number;
  paid: boolean;
  paymentMethod: PaymentMethod;
  counterparty: string;
}

export const defaultPayable = (counterparty = ''): PayableState => ({ enabled: true, dueDate: todayInput(), installments: 1, paid: false, paymentMethod: 'TRANSFER', counterparty });

export function payablePayload(p: PayableState) {
  if (!p.enabled) return null;
  return { dueDate: p.dueDate, installments: p.installments, paid: p.paid, paymentMethod: p.paid ? p.paymentMethod : null, counterparty: p.counterparty || null };
}

/** Conta a pagar gerada na compra do veículo (pagamento ao vendedor). */
export function PayableFields({ value, onChange }: { value: PayableState; onChange: (v: PayableState) => void }) {
  const set = (patch: Partial<PayableState>) => onChange({ ...value, ...patch });
  return (
    <div className="space-y-3 rounded-lg border border-border p-3">
      <label className="flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" checked={value.enabled} onChange={(e) => set({ enabled: e.target.checked })} /> Lançar conta a pagar da compra
      </label>
      {value.enabled && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Pagar a"><Input value={value.counterparty} onChange={(e) => set({ counterparty: e.target.value })} placeholder="Vendedor do veículo" /></Field>
          <Field label="Vencimento"><Input type="date" value={value.dueDate} onChange={(e) => set({ dueDate: e.target.value })} /></Field>
          <Field label="Parcelas"><Input type="number" min={1} max={60} value={value.installments} onChange={(e) => set({ installments: Math.max(1, Number(e.target.value) || 1) })} /></Field>
          <div className="space-y-2">
            <label className="flex items-center gap-2 pt-6 text-sm"><input type="checkbox" checked={value.paid} onChange={(e) => set({ paid: e.target.checked })} /> {value.installments > 1 ? '1ª parcela já paga' : 'Já pago'}</label>
            {value.paid && (
              <Select value={value.paymentMethod} onChange={(e) => set({ paymentMethod: e.target.value as PaymentMethod })}>
                {(['TRANSFER', 'PIX', 'CASH', 'BANK_SLIP', 'OTHER'] as PaymentMethod[]).map((m) => <option key={m} value={m}>{PAYMENT_METHOD_LABELS[m]}</option>)}
              </Select>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

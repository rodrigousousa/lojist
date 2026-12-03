'use client';

import { useSyncExternalStore } from 'react';
import { PLANS } from '../landing-content';

/** Estado compartilhado da landing: placa digitada e plano/período escolhidos. */
interface Estado {
  placa: string | null;
  plano: number;
  anual: boolean;
}

let estado: Estado = { placa: null, plano: PLANS.defaultIndex, anual: false };
const ouvintes = new Set<() => void>();

export function setEstado(patch: Partial<Estado>) {
  estado = { ...estado, ...patch };
  ouvintes.forEach((f) => f());
}

export function useEstado() {
  return useSyncExternalStore(
    (f) => {
      ouvintes.add(f);
      return () => ouvintes.delete(f);
    },
    () => estado,
    () => estado,
  );
}

export const PLACA_EXEMPLO = 'BRA2E19';

export function precoAtual(e: Estado) {
  const p = PLANS.items[e.plano];
  return e.anual ? p.annual : p.monthly;
}

export function formatReais(v: number) {
  return v.toLocaleString('pt-BR');
}

'use client';

import { PLANS } from '../landing-content';
import { useEstado, PLACA_EXEMPLO } from './estado';
import { Pilula } from './ui';

export function Fecho() {
  const e = useEstado();
  return (
    <>
      <p className="lj-fecho__placa" data-fit="fecho">
        <span className="lj-ponto aceso lj-respira" />
        <span>{e.placa ?? PLACA_EXEMPLO}</span>
      </p>
      <div className="lj-fecho__base sobe" data-revelar>
        <p>da avaliação à venda, no plano <strong>{PLANS.items[e.plano].name}</strong>.</p>
        <div className="lj-acoes">
          <Pilula href="/login" contorno>Entrar</Pilula>
          <Pilula href="#interesse">Falar com vendas</Pilula>
        </div>
      </div>
    </>
  );
}

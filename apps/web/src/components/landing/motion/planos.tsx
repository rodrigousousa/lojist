'use client';

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { PLANS } from '../landing-content';
import { formatReais, precoAtual, setEstado, useEstado, PLACA_EXEMPLO } from './estado';
import { Pilula } from './ui';

/** Número que rola para cima ao mudar (cópia nova entra por baixo). */
function Rolo({ valor, i }: { valor: string; i: number }) {
  const [par, setPar] = useState<{ atual: string; anterior: string | null; fase: 'parado' | 'entrando' }>({ atual: valor, anterior: null, fase: 'parado' });
  const primeiro = useRef(true);
  useEffect(() => {
    if (primeiro.current) { primeiro.current = false; return; }
    setPar((p) => ({ atual: valor, anterior: p.atual, fase: 'entrando' }));
    const r = requestAnimationFrame(() => requestAnimationFrame(() => setPar((p) => ({ ...p, fase: 'parado' }))));
    const t = window.setTimeout(() => setPar((p) => ({ ...p, anterior: null })), 900);
    return () => { cancelAnimationFrame(r); clearTimeout(t); };
  }, [valor]);
  return (
    <span className="lj-rolo" style={{ ['--i' as string]: i }}>
      {par.anterior !== null && <span className={par.fase === 'entrando' ? '' : 'sai'} aria-hidden>{par.anterior}</span>}
      <span className={par.fase === 'entrando' ? 'entra' : ''}>{par.atual}</span>
    </span>
  );
}

export function Planos() {
  const e = useEstado();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function teclas(ev: KeyboardEvent) {
    const d = ev.key === 'ArrowDown' || ev.key === 'ArrowRight' ? 1 : ev.key === 'ArrowUp' || ev.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    ev.preventDefault();
    const n = (e.plano + d + PLANS.items.length) % PLANS.items.length;
    setEstado({ plano: n });
    refs.current[n]?.focus();
  }

  const plano = PLANS.items[e.plano];
  return (
    <>
      <div className="lj-planos__cab">
        <div />
        <div className={`lj-alterna${e.anual ? ' anual' : ''}`} role="group" aria-label="Período de cobrança">
          <span className="lj-alterna__fundo" />
          <button type="button" aria-pressed={!e.anual} onClick={() => setEstado({ anual: false })}>Mensal</button>
          <button type="button" aria-pressed={e.anual} onClick={() => setEstado({ anual: true })}>Anual<span className="desc">{PLANS.annualDiscountLabel}</span></button>
        </div>
      </div>
      <div className="lj-planos__lista" role="radiogroup" aria-label="Planos" onKeyDown={teclas}>
        {PLANS.items.map((p, i) => (
          <button
            key={p.name}
            ref={(el) => { refs.current[i] = el; }}
            type="button"
            role="radio"
            aria-checked={e.plano === i}
            tabIndex={e.plano === i ? 0 : -1}
            className="lj-plano sobe"
            data-revelar
            style={{ ['--d' as string]: `${i * 80}ms` }}
            onClick={() => setEstado({ plano: i })}
          >
            <span className="lj-ponto" />
            <span className="lj-plano__nome">{p.name}</span>
            <span className="lj-plano__spec">{p.spec}</span>
            <span className="lj-plano__preco">
              <small>R$</small>
              <Rolo valor={formatReais(e.anual ? p.annual : p.monthly)} i={i} />
              <small className="mes">/mês</small>
            </span>
          </button>
        ))}
      </div>
      <div className="lj-planos__resumo sobe" data-revelar>
        <p>
          <strong>{e.placa ?? PLACA_EXEMPLO}</strong> avaliado no plano <strong>{plano.name}</strong>,{' '}
          <strong>R$ {formatReais(precoAtual(e))} por mês</strong>{e.anual ? ', pago por ano' : ''}.{' '}
          {PLANS.aPreencher && <span className="lj-preencher" title="Preços ilustrativos: a definir pela Ralyze Tech">preços a preencher</span>}
        </p>
        <Pilula href="#interesse">Falar com vendas</Pilula>
      </div>
      <p className="lj-mini" style={{ marginTop: 18 }}>{PLANS.footnote}</p>
    </>
  );
}

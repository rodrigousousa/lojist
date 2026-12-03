'use client';

import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { evaluatePurchase, formatBps, formatCents, isValidPlate, normalizePlate } from '@lojist/shared';
import { EVALUATION } from '../landing-content';
import { setEstado, PLACA_EXEMPLO } from './estado';
import { Seta } from './ui';

type Fase = 'vazio' | 'procurando' | 'pronto';

/** FIPE de exemplo, determinística: a mesma placa dá sempre o mesmo valor (R$ 35 mil a R$ 180 mil). */
function fipeDeExemplo(placa: string) {
  let h = 2166136261;
  for (const c of placa) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const reais = 35_000 + (Math.abs(h) % 1451) * 100;
  return reais * 100;
}

function validar(v: string): string | null {
  if (!v) return 'Digite a placa do veículo.';
  if (/[^A-Z0-9]/.test(v)) return 'Use só letras e números.';
  if (v.length !== 7) return 'A placa tem 7 caracteres.';
  if (!isValidPlate(v)) return 'Placa não reconhecida: use o formato BRA2E19 ou ABC1234.';
  return null;
}

export function Avaliacao() {
  const [valor, setValor] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [fase, setFase] = useState<Fase>('vazio');
  const [passoAtivo, setPassoAtivo] = useState(0);
  const [procurandoAte, setProcurandoAte] = useState(-1);
  const [foco, setFoco] = useState(false);
  const [caret, setCaret] = useState(0);
  const [cursorX, setCursorX] = useState(0);
  const [preco, setPreco] = useState<number | null>(null);
  const [placa, setPlaca] = useState<string | null>(null);
  const linha = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const antes = useRef<HTMLSpanElement>(null);
  const timers = useRef<number[]>([]);

  const fipe = placa ? fipeDeExemplo(placa) : null;
  const politica = { marginType: 'FIXED' as const, minDiscountCents: EVALUATION.examplePolicyCents };
  const outcome = evaluatePurchase({ fipeValueCents: fipe, askingPriceCents: preco, policy: politica });

  // Posição do cursor de luz: largura do texto antes do cursor do campo.
  useLayoutEffect(() => {
    setCursorX(antes.current?.offsetWidth ?? 0);
  }, [valor, caret, foco]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  function consultar(p: string) {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setErro(null);
    setPlaca(p);
    setEstado({ placa: p });
    setFase('procurando');
    setPreco(fipeDeExemplo(p) - 200_000); // pedido inicial: R$ 2.000 abaixo da FIPE
    EVALUATION.steps.forEach((_, i) => {
      timers.current.push(window.setTimeout(() => { setProcurandoAte(i); setPassoAtivo(i); }, i * 380));
    });
    timers.current.push(window.setTimeout(() => { setFase('pronto'); setProcurandoAte(-1); setPassoAtivo(3); }, EVALUATION.steps.length * 380 + 300));
  }

  function aoDigitar(raw: string) {
    const v = normalizePlate(raw).slice(0, 7);
    setValor(v);
    setErro(null);
    linha.current?.classList.remove('erro');
    setCaret(input.current?.selectionStart ?? v.length);
    timers.current.forEach(clearTimeout);
    if (v.length === 7 && isValidPlate(v)) {
      timers.current = [window.setTimeout(() => consultar(v), 450)];
    } else if (v.length < 7) {
      setFase('vazio');
    }
  }

  function enviar(e: FormEvent) {
    e.preventDefault();
    const msg = validar(valor);
    if (msg) {
      setErro(msg);
      const el = linha.current;
      if (el) {
        el.classList.add('erro');
        el.classList.remove('treme');
        void el.offsetWidth;
        el.classList.add('treme');
      }
      return;
    }
    consultar(valor);
  }

  const sufixo = EVALUATION.steps[passoAtivo].suffix;
  const vazio = valor.length === 0;

  const estados = [
    { estado: fase === 'vazio' ? 'Digite uma placa' : procurandoAte === 0 ? 'Consultando…' : 'Tabela de referência', valor: fase === 'vazio' ? '—' : formatCents(fipe) },
    { estado: 'Regra definida pelo dono da loja', valor: `${formatCents(EVALUATION.examplePolicyCents)} abaixo da FIPE` },
    { estado: 'FIPE − desconto mínimo', valor: fase === 'vazio' ? '—' : formatCents(outcome.maxPurchasePriceCents) },
  ];

  return (
    <div className="lj-busca" data-revelar>
      <form onSubmit={enviar} noValidate>
        <label className="lj-busca__rotulo" htmlFor="lj-placa">Placa do veículo</label>
        <div className="lj-busca__linha" ref={linha}>
          <div className="lj-busca__campo">
            <div className="lj-busca__espelho" aria-hidden>
              <span ref={antes} style={{ position: 'absolute', visibility: 'hidden', whiteSpace: 'pre' }}>{valor.slice(0, caret)}</span>
              {vazio ? <span className="lj-busca__ph">{PLACA_EXEMPLO}</span> : <span className="lj-busca__texto">{valor}</span>}
              <span className={`lj-busca__sufixo${foco && !vazio && caret === valor.length ? ' afastado' : ''}`}>
                <span className="busca__ponto">·<span className="busca__luz" /></span>
                {sufixo}
              </span>
            </div>
            {foco && <span className="lj-cursor" style={{ left: vazio ? '-0.3em' : cursorX }} />}
            <input
              id="lj-placa"
              ref={input}
              value={valor}
              onChange={(e) => aoDigitar(e.target.value)}
              onSelect={(e) => setCaret(e.currentTarget.selectionStart ?? valor.length)}
              onKeyUp={(e) => setCaret(e.currentTarget.selectionStart ?? valor.length)}
              onFocus={() => setFoco(true)}
              onBlur={() => setFoco(false)}
              maxLength={9}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              aria-describedby="lj-placa-erro"
              aria-invalid={!!erro}
            />
          </div>
          <Seta tipo="submit" rotulo="Simular avaliação" grande />
        </div>
        <p id="lj-placa-erro" className="lj-busca__erro" role="alert">{erro}</p>
      </form>

      <div className="lj-passos">
        {EVALUATION.steps.map((s, i) => {
          const pronto = fase === 'pronto' || (fase === 'procurando' && procurandoAte > i);
          return (
            <div key={s.key} className={`lj-passo${fase === 'procurando' && procurandoAte === i ? ' procurando' : ''}`}>
              <button type="button" className="lj-passo__nome" onClick={() => setPassoAtivo(i)} aria-pressed={passoAtivo === i}>
                <span className={`lj-ponto${pronto && (i < 3 || outcome.result === 'WITHIN_POLICY') ? ' aceso' : ''}`} />
                {s.name}
              </button>
              {i < 3 ? (
                <>
                  <p className="lj-passo__estado">{estados[i].estado}</p>
                  <p className="lj-passo__valor">{fase === 'procurando' && procurandoAte <= i && i !== 1 ? '…' : estados[i].valor}</p>
                </>
              ) : fase !== 'pronto' ? (
                <>
                  <p className="lj-passo__estado">{fase === 'procurando' ? 'Calculando…' : 'Aguardando a placa'}</p>
                  <p className="lj-passo__valor">—</p>
                </>
              ) : (
                <>
                  <p className={`lj-passo__valor ${outcome.result === 'WITHIN_POLICY' ? 'ok' : 'fora'}`}>
                    {outcome.result === 'WITHIN_POLICY' ? '● Dentro da política' : `✕ Fora · faltam ${formatCents(outcome.asking?.remainingToNegotiateCents ?? 0)}`}
                  </p>
                  <div className="lj-preco">
                    <label htmlFor="lj-preco">Preço pedido</label>
                    <input
                      id="lj-preco"
                      inputMode="numeric"
                      value={preco === null ? '' : formatCents(preco)}
                      onChange={(e) => { const d = e.target.value.replace(/\D/g, '').slice(0, 11); setPreco(d ? Number(d) : null); }}
                    />
                  </div>
                  {outcome.asking && (
                    <p className="lj-passo__estado">Diferença para a FIPE: {formatCents(outcome.asking.discountCents)} ({formatBps(outcome.asking.discountBps)})</p>
                  )}
                </>
              )}
            </div>
          );
        })}
      </div>
      <p className="lj-mini lj-aval__nota">Simulação · valores de exemplo. {EVALUATION.note}</p>
    </div>
  );
}

'use client';

import { useEffect, useRef, useState } from 'react';
import { BOARD_STAGES, BOARD_STORES } from '../landing-content';

/** Larguras fixas (em caracteres) de cada coluna do painel. */
const W = { placa: 7, loja: 6, etapa: 10, dias: 3, margem: 8 };

interface Linha {
  placa: string;
  loja: string;
  etapa: number;
  dias: number;
  margem: string;
}

const L = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const N = '0123456789';
const pick = (s: string) => s[Math.floor(Math.random() * s.length)];
const placaNova = () => pick(L) + pick(L) + pick(L) + pick(N) + pick(L) + pick(N) + pick(N);
const margemNova = () => `R$ ${(Math.floor(Math.random() * 70) * 100 + 1800).toLocaleString('pt-BR')}`;
const pad = (s: string, n: number, right = false) => (right ? s.padStart(n, ' ') : s.padEnd(n, ' ')).slice(0, n);

const INICIAL: Linha[] = [
  { placa: 'QRT4E21', loja: 'MATRIZ', etapa: 3, dias: 12, margem: 'R$ 6.400' },
  { placa: 'BXT3F45', loja: 'CENTRO', etapa: 1, dias: 3, margem: 'R$ 3.900' },
  { placa: 'RST4G56', loja: 'SUL', etapa: 4, dias: 21, margem: 'R$ 5.200' },
  { placa: 'KDR7A22', loja: 'MATRIZ', etapa: 0, dias: 0, margem: 'R$ 8.700' },
  { placa: 'JHL8D19', loja: 'SUL', etapa: 2, dias: 7, margem: 'R$ 2.300' },
  { placa: 'MNK2B87', loja: 'CENTRO', etapa: 5, dias: 34, margem: 'R$ 4.800' },
];

/** Uma palavra em placas de letra; vira só o caractere que mudou. */
function Palavra({ texto, largura, vendido, alinharDireita }: { texto: string; largura: number; vendido?: boolean; alinharDireita?: boolean }) {
  const chars = pad(texto, largura, alinharDireita).split('');
  const anterior = useRef<string[]>(chars);
  const refs = useRef<(HTMLSpanElement | null)[]>([]);
  const [mostrado, setMostrado] = useState(chars);
  const alvo = chars.join('');

  useEffect(() => {
    const novos = alvo.split('');
    const reduzir = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timers: number[] = [];
    let ordem = 0;
    novos.forEach((c, i) => {
      if (c === anterior.current[i]) return;
      const atraso = ordem++ * 30;
      const el = refs.current[i];
      if (reduzir || !el) {
        timers.push(window.setTimeout(() => setMostrado((m) => Object.assign([...m], { [i]: c })), reduzir ? atraso * 3 : 0));
        return;
      }
      timers.push(
        window.setTimeout(() => {
          el.classList.remove('vira');
          void el.offsetWidth;
          el.classList.add('vira');
          // troca o caractere na metade do giro
          timers.push(window.setTimeout(() => setMostrado((m) => Object.assign([...m], { [i]: c })), 130));
        }, atraso),
      );
    });
    anterior.current = novos;
    return () => timers.forEach(clearTimeout);
  }, [alvo]);

  return (
    <span className={`lj-palavra${vendido ? ' vendido' : ''}`}>
      {mostrado.map((c, i) => (
        <span key={i} ref={(el) => { refs.current[i] = el; }} className="lj-placa" onAnimationEnd={(e) => e.currentTarget.classList.remove('vira')}>
          {c === ' ' ? ' ' : c}
        </span>
      ))}
    </span>
  );
}

/** Painel do pátio: veículos avançando pelas etapas, ao vivo. */
export function Painel() {
  const [linhas, setLinhas] = useState(INICIAL);
  const raiz = useRef<HTMLDivElement>(null);
  const cursor = useRef(0);

  useEffect(() => {
    let visivel = false;
    let timer: number | undefined;
    let comecou = false;
    const ordem = [0, 3, 1, 4, 2, 5];
    const passo = () => {
      setLinhas((ls) => {
        const i = ordem[cursor.current++ % ordem.length];
        const l = ls[i];
        const nova: Linha =
          l.etapa >= BOARD_STAGES.length - 1
            ? { placa: placaNova(), loja: BOARD_STORES.filter((s) => s !== l.loja)[Math.floor(Math.random() * 2)], etapa: 0, dias: 0, margem: margemNova() }
            : { ...l, etapa: l.etapa + 1, dias: l.dias + 1 + Math.floor(Math.random() * 5) };
        return ls.map((x, j) => (j === i ? nova : x));
      });
    };
    const ligar = () => {
      if (timer || !visivel || document.hidden) return;
      timer = window.setInterval(passo, 1700);
    };
    const desligar = () => {
      if (timer) window.clearInterval(timer);
      timer = undefined;
    };
    const io = new IntersectionObserver(([e]) => {
      visivel = e.isIntersecting;
      if (!visivel) return desligar();
      if (!comecou) {
        comecou = true;
        window.setTimeout(ligar, 2200);
      } else ligar();
    });
    if (raiz.current) io.observe(raiz.current);
    const vis = () => (document.hidden ? desligar() : ligar());
    document.addEventListener('visibilitychange', vis);
    return () => {
      io.disconnect();
      desligar();
      document.removeEventListener('visibilitychange', vis);
    };
  }, []);

  return (
    <div
      ref={raiz}
      className="lj-painel"
      role="img"
      aria-label="Painel ilustrativo do pátio: seis veículos com placa, loja, etapa do estoque, dias e margem, avançando da avaliação até vendido."
    >
      <div className="lj-painel__tabela" aria-hidden>
        <span className="lj-painel__cab">Placa</span>
        <span className="lj-painel__cab col-loja">Loja</span>
        <span className="lj-painel__cab">Etapa</span>
        <span className="lj-painel__cab col-dias">Dias</span>
        <span className="lj-painel__cab col-margem">Margem</span>
        {linhas.map((l, i) => {
          const vendido = l.etapa === BOARD_STAGES.length - 1;
          return (
            <div key={i} style={{ display: 'contents' }}>
              <Palavra texto={l.placa} largura={W.placa} />
              <span className="col-loja"><Palavra texto={l.loja} largura={W.loja} /></span>
              <span className="lj-painel__etapa">
                <span className={`lj-ponto${vendido ? ' aceso' : ''}`} />
                <Palavra texto={BOARD_STAGES[l.etapa]} largura={W.etapa} vendido={vendido} />
              </span>
              <span className="col-dias"><Palavra texto={String(l.dias)} largura={W.dias} alinharDireita /></span>
              <span className="col-margem"><Palavra texto={l.margem} largura={W.margem} alinharDireita /></span>
            </div>
          );
        })}
      </div>
      <div className="lj-painel__rodape lj-mini">
        <span className="lj-ponto aceso lj-respira" /> Pátio ao vivo · exemplo ilustrativo
      </div>
    </div>
  );
}

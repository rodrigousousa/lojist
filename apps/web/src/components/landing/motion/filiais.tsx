'use client';

import { useEffect, useRef, useState } from 'react';
import { BRANCHES } from '../landing-content';

/** Três filiais: um veículo é transferido da Sul para a Centro e vendido lá. */
export function Filiais() {
  const raiz = useRef<HTMLDivElement>(null);
  const [fase, setFase] = useState<0 | 1 | 2 | 3>(0); // 0 parado · 1 acende · 2 transferido · 3 vendido
  const { moving } = BRANCHES;

  useEffect(() => {
    const el = raiz.current;
    if (!el) return;
    const t: number[] = [];
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        t.push(window.setTimeout(() => setFase(1), 700));
        t.push(window.setTimeout(() => setFase(2), 1500));
        t.push(window.setTimeout(() => setFase(3), 2600));
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => { io.disconnect(); t.forEach(clearTimeout); };
  }, []);

  const local = fase >= 2 ? moving.to : moving.from;
  const contagem = BRANCHES.stores.map((s, i) => {
    if (fase < 2) return s.count;
    if (i === moving.from) return s.count - 1;
    if (i === moving.to) return fase === 3 ? s.count : s.count + 1;
    return s.count;
  });

  return (
    <div className="lj-lojas" ref={raiz}>
      {BRANCHES.stores.map((s, i) => (
        <div key={s.name} className="lj-loja">
          <div className="lj-loja__cab">
            <span className="lj-loja__nome">{s.name}</span>
            <span className="lj-loja__n">{contagem[i]} no estoque</span>
          </div>
          <ul>
            {i === local && (
              <li className={fase >= 1 ? 'luz' : ''} style={fase === 3 ? { opacity: 0.35 } : undefined}>
                <span className="pl">{moving.plate}</span>
                <span>{moving.price}</span>
              </li>
            )}
            {s.rows.map(([p, v]) => (
              <li key={p}><span className="pl">{p}</span><span>{v}</span></li>
            ))}
          </ul>
          <p className={`lj-loja__aviso${(fase === 2 && i === moving.to) || (fase === 3 && i === moving.to) ? ' on' : ''}`}>
            <span className="lj-ponto aceso" /> {fase === 3 ? 'Vendido aqui' : 'Transferido da Sul'}
          </p>
        </div>
      ))}
    </div>
  );
}

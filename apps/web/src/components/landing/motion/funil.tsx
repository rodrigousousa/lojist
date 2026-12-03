'use client';

import { useEffect, useRef, useState } from 'react';
import { FUNNEL } from '../landing-content';

/** Funil ilustrativo: um lead percorre as etapas pelas automações reais do sistema. */
export function Funil() {
  const raiz = useRef<HTMLDivElement>(null);
  const [etapa, setEtapa] = useState(0); // etapa do lead que anda
  const [evento, setEvento] = useState<string | null>(null);
  const [ganho, setGanho] = useState(false);
  const [saiu, setSaiu] = useState(false);

  useEffect(() => {
    const el = raiz.current;
    if (!el) return;
    const timers: number[] = [];
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        const ev = FUNNEL.walker.events;
        timers.push(window.setTimeout(() => { setEvento(ev[0]); setEtapa(1); }, 600));
        timers.push(window.setTimeout(() => { setEvento(ev[1]); setEtapa(2); }, 1600));
        timers.push(window.setTimeout(() => { setEvento(ev[2]); setEtapa(3); }, 2600));
        timers.push(window.setTimeout(() => { setEvento(ev[3]); setGanho(true); }, 3600));
        timers.push(window.setTimeout(() => setSaiu(true), 4800));
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => { io.disconnect(); timers.forEach(clearTimeout); };
  }, []);

  const contagem = FUNNEL.stages.map((_, i) => FUNNEL.leads.filter((l) => l.stage === i).length + (!saiu && etapa === i ? 1 : 0));

  return (
    <>
    <div className="lj-funil__quadro" ref={raiz} aria-label="Funil ilustrativo: um lead avança de Novo lead até a venda concluída." role="img">
      {FUNNEL.stages.map((s, i) => (
        <div key={s} className="lj-coluna" aria-hidden>
          <div className="lj-coluna__cab">
            <span className="lj-coluna__nome">{s}</span>
            <span className="lj-coluna__n">{contagem[i]}</span>
          </div>
          {etapa === i && !saiu && (
            <div className={`lj-lead andando${ganho ? ' ganho' : ''}`}>
              {FUNNEL.walker.name}
              <div className="lj-lead__src"><span className="lj-ponto aceso" /> {FUNNEL.walker.source}</div>
              {evento && <div className="lj-lead__evento">{evento}</div>}
            </div>
          )}
          {FUNNEL.leads.filter((l) => l.stage === i).map((l) => (
            <div key={l.name} className="lj-lead">
              {l.name}
              <div className="lj-lead__src"><span className="lj-ponto" /> {l.source}</div>
            </div>
          ))}
        </div>
      ))}
    </div>
    <p className={`lj-funil__ganho${saiu ? ' on' : ''}`} aria-live="polite">
      <span className="lj-ponto aceso" /> {FUNNEL.walker.name}: venda concluída · lead marcado como ganho automaticamente
    </p>
    </>
  );
}

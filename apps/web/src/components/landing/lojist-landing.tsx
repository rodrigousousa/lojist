import '@fontsource-variable/archivo/wdth.css';
import './landing.css';
import { BRANCHES, COMING_SOON, CONTACT, EVALUATION, FLOW, FOOTER, FUNNEL, HERO, INTEREST, NUMBERS, PLANS, SECURITY } from './landing-content';
import { Motor } from './motion/motor';
import { Nav } from './motion/nav';
import { Painel } from './motion/painel';
import { Avaliacao } from './motion/avaliacao';
import { Funil } from './motion/funil';
import { Filiais } from './motion/filiais';
import { Planos } from './motion/planos';
import { Interesse } from './motion/interesse';
import { Fecho } from './motion/fecho';
import { Pilula, Seta, Titulo } from './motion/ui';

function Topo({ linhas, texto }: { linhas: readonly string[]; texto: string }) {
  return (
    <div className="lj-grid lj-topo">
      <Titulo linhas={linhas} />
      <div className="lj-lado">
        <p className="lj-corpo sobe" data-revelar>{texto}</p>
      </div>
    </div>
  );
}

/** Página de apresentação: o painel de partidas do pátio. */
export function LojistLanding() {
  return (
    <div className="lj">
      <Motor />
      <Nav />
      <div className="lj-barra" data-barra aria-hidden><div className="lj-barra__polegar" /></div>

      <main>
        {/* 01 — Hero */}
        <section className="lj-hero lj-wrap" aria-labelledby="lj-hero-titulo">
          <div className="lj-grid lj-topo">
            <div className="lj-tit">
              <h1 id="lj-hero-titulo" className="lj-h1" data-hero data-revelar>
                {HERO.title.map((l, i) => (
                  <span key={i} className="linha" style={{ ['--i' as string]: i }}><span>{l}</span></span>
                ))}
              </h1>
            </div>
            <div className="lj-lado">
              <p className="lj-corpo sobe" data-hero data-revelar>{HERO.text}</p>
              <div className="lj-acoes sobe" data-hero data-revelar style={{ ['--d' as string]: '80ms' }}>
                <Pilula href="#interesse">Falar com vendas</Pilula>
                <Seta href="#plataforma" rotulo="Conhecer a plataforma" />
              </div>
            </div>
          </div>
          <Painel />
        </section>

        {/* 02 — Fluxo */}
        <section id="plataforma" className="lj-fluxo lj-wrap">
          <Topo linhas={FLOW.title} texto={FLOW.text} />
          <ol className="lj-fluxo__lista" data-fluxo>
            {FLOW.steps.map((s) => (
              <li key={s.name} className="lj-fluxo__item">
                <span className="lj-ponto" />
                <p className="lj-fluxo__nome" style={{ margin: 0 }}>{s.name}</p>
                <p className="lj-fluxo__txt">{s.text}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* 03 — Avaliação pela placa */}
        <section id="avaliacao" className="lj-aval lj-wrap">
          <Topo linhas={EVALUATION.title} texto={EVALUATION.text} />
          <Avaliacao />
        </section>

        {/* 04 — Funil (CRM) */}
        <section id="funil" className="lj-funil lj-wrap">
          <Topo linhas={FUNNEL.title} texto={FUNNEL.text} />
          <Funil />
          <p className="lj-mini lj-funil__nota">{FUNNEL.footnote} Nomes ilustrativos.</p>
        </section>

        {/* 05 — Filiais */}
        <section id="filiais" className="lj-filiais lj-wrap">
          <Topo linhas={BRANCHES.title} texto={BRANCHES.text} />
          <Filiais />
        </section>

        {/* 06 — Planos */}
        <section id="planos" className="lj-planos lj-wrap">
          <Titulo linhas={PLANS.title} />
          <Planos />
        </section>

        {/* 07 — Números (só os verdadeiros) */}
        <section className="lj-numeros lj-wrap" aria-label="Números">
          {NUMBERS.map((n, i) => (
            <div key={n.value} className={`lj-grid lj-num ${i === 0 ? 'lj-num--a' : 'lj-num--b'}`} data-revelar>
              <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden>
                <filter id={`lj-blur-${i}`} x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="70 0" />
                </filter>
              </svg>
              <p className="lj-num__valor" style={{ filter: `url(#lj-blur-${i})` }}>{n.value}</p>
              <p className="lj-num__leg sobe" style={{ ['--d' as string]: '550ms' }}>
                {n.caption[0]}
                <span>{n.caption[1]}</span>
              </p>
            </div>
          ))}
        </section>

        {/* 08 — Segurança */}
        <section id="seguranca" className="lj-seg lj-wrap">
          <div className="lj-grid">
            <div className="lj-seg__txt">
              <Titulo linhas={SECURITY.title} />
              <p className="lj-corpo sobe" data-revelar>{SECURITY.text}</p>
              <ul className="lj-seg__lista sobe" data-revelar style={{ ['--d' as string]: '120ms' }}>
                {SECURITY.points.map((p) => <li key={p}><span className="lj-ponto aceso" /> {p}</li>)}
              </ul>
            </div>
            <div className="lj-seg__arte" data-revelar aria-hidden>
              <svg className="lj-cadeado" viewBox="0 0 120 140" strokeLinecap="round" strokeLinejoin="round">
                <path d="M34 62V44a26 26 0 0 1 52 0v18" />
                <rect x="18" y="62" width="84" height="66" rx="14" />
                <circle cx="60" cy="92" r="8" />
                <path d="M60 100v12" />
              </svg>
            </div>
          </div>
        </section>

        {/* 09 — Interesse */}
        <section id="interesse" className="lj-interesse lj-wrap">
          <Titulo linhas={INTEREST.title} />
          <Interesse />
        </section>

        {/* Fecho */}
        <section className="lj-fecho lj-wrap" aria-label="Fecho">
          <Fecho />
        </section>
      </main>

      <footer className="lj-rodape lj-wrap">
        <div className="lj-grid lj-rodape__cols">
          <div className="lj-rodape__status">
            <span>Em breve:</span>
            <span>{COMING_SOON.join(' · ')}</span>
          </div>
          <nav className="lj-rodape__links" aria-label="Rodapé">
            {FOOTER.map((c) => (
              <div key={c.title}>
                <h3>{c.title}</h3>
                <ul>
                  {c.links.map(([label, href]) => (
                    <li key={label}><a href={href} className="lj-link">{label}</a></li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <div className="lj-rodape__legal">
          <span>
            © {new Date().getFullYear()} Ralyze Tech Ltda. · CNPJ {CONTACT.cnpj ?? <span className="lj-preencher">a preencher</span>} · Placas, valores de FIPE, preços e nomes desta página são ilustrativos.
          </span>
          <span>
            Termos <span className="lj-preencher">a preencher</span> · Privacidade <span className="lj-preencher">a preencher</span> · <a href="#lj-hero-titulo" className="lj-link">Voltar ao topo</a>
          </span>
        </div>
        <span className="lj-gigante" data-fit="gigante" aria-hidden>Lojist</span>
      </footer>
    </div>
  );
}

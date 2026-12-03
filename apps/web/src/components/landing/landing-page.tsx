import Link from 'next/link';
import { ArrowRight, Camera, Check, CheckCircle2, ChevronDown, Sparkles, XCircle } from 'lucide-react';
import { Logo } from '@/components/logo';
import { LandingHeader, Reveal } from './landing-header';
import { AUDIENCES, COMING_SOON, CYCLE, EVALUATION_STEPS, FAQ, FEATURES, HIGHLIGHTS, TRUST, type Feature } from './landing-content';

function SectionTitle({ eyebrow, title, description, center = true, dark = false }: { eyebrow: string; title: string; description?: string; center?: boolean; dark?: boolean }) {
  return (
    <div className={center ? 'mx-auto max-w-2xl text-center' : 'max-w-2xl'}>
      <p className={`text-sm font-semibold tracking-wide uppercase ${dark ? 'text-[#7ea0ff]' : 'text-brand'}`}>{eyebrow}</p>
      <h2 className={`mt-3 text-3xl font-semibold tracking-tight sm:text-4xl ${dark ? 'text-white' : ''}`}>{title}</h2>
      {description && <p className={`mt-4 text-base leading-relaxed ${dark ? 'text-white/70' : 'text-muted'}`}>{description}</p>}
    </div>
  );
}

/** Celular ilustrando a leitura da placa e o resultado da avaliação (ilustrativo). */
function PhoneMock() {
  return (
    <div className="relative mx-auto w-[280px] sm:w-[300px]" aria-hidden>
      <div className="absolute -inset-10 rounded-full bg-[#4f7cff]/25 blur-3xl" />
      <div className="relative rounded-[2.6rem] border border-white/15 bg-[#0d1220] p-3 shadow-2xl shadow-black/50">
        <div className="overflow-hidden rounded-[2rem] bg-[#f6f7f9] text-[#0f172a]">
          <div className="flex items-center justify-between bg-white px-5 py-3 text-[11px] font-semibold">
            <span>Nova avaliação</span>
            <span className="rounded-full bg-[#e8eefc] px-2 py-0.5 text-[#1d4ed8]">FIPE dez/26</span>
          </div>
          {/* Placa lida pela câmera */}
          <div className="relative mx-4 mt-4 overflow-hidden rounded-xl bg-[#1b2230] p-4">
            <div className="absolute inset-x-6 top-1/2 h-px animate-pulse bg-[#4f7cff]" />
            <div className="mx-auto w-44 overflow-hidden rounded-md border-2 border-[#222] bg-white">
              <div className="bg-[#1f3f9f] py-0.5 text-center text-[8px] font-bold tracking-[0.3em] text-white">BRASIL</div>
              <div className="py-1 text-center font-mono text-2xl font-bold tracking-[0.15em]">RLZ2E26</div>
            </div>
            <p className="mt-2 flex items-center justify-center gap-1 text-[10px] text-white/80"><Camera className="size-3" /> Placa identificada</p>
          </div>
          <div className="mx-4 mt-3 rounded-xl bg-white p-3 text-[11px] shadow-sm">
            <p className="font-semibold">Jeep Compass Longitude 2022</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <div><p className="text-[#64748b]">Valor FIPE</p><p className="font-semibold">R$ 160.000</p></div>
              <div><p className="text-[#64748b]">Máximo da loja</p><p className="font-semibold">R$ 155.000</p></div>
            </div>
          </div>
          <div className="mx-4 mt-3 mb-5 overflow-hidden rounded-xl border border-[#047857]/25 bg-[#e6f6ef] p-3 text-[#047857]">
            <p className="flex items-center gap-1.5 text-sm font-semibold"><CheckCircle2 className="size-4" /> Dentro da política</p>
            <p className="mt-1 text-[11px]">Negociado por R$ 153.000 · R$ 7.000 abaixo da FIPE</p>
          </div>
        </div>
      </div>
      {/* Cartões flutuantes */}
      <div className="absolute top-10 -left-44 hidden w-48 rounded-xl border border-white/10 bg-white/95 p-3 text-[11px] text-[#0f172a] shadow-xl lg:block">
        <p className="text-[#64748b]">Preço pedido</p>
        <p className="font-semibold">R$ 158.000</p>
        <p className="mt-1 flex items-center gap-1 text-[#be123c]"><XCircle className="size-3" /> Faltam R$ 3.000</p>
      </div>
      <div className="absolute -right-44 bottom-12 hidden w-48 rounded-xl border border-white/10 bg-white/95 p-3 text-[11px] text-[#0f172a] shadow-xl lg:block">
        <p className="text-[#64748b]">Venda nº 1 concluída</p>
        <p className="font-semibold">Lucro bruto R$ 18.200</p>
        <p className="mt-1 text-[#047857]">Comissão R$ 1.820 gerada</p>
      </div>
    </div>
  );
}

function FeatureCard({ f }: { f: Feature }) {
  const Icon = f.icon;
  return (
    <div className="group h-full rounded-2xl border border-border bg-surface p-6 transition hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-lg hover:shadow-brand/5">
      <div className="grid size-11 place-items-center rounded-xl bg-brand-soft text-brand transition group-hover:bg-brand group-hover:text-brand-fg"><Icon className="size-5" /></div>
      <h3 className="mt-4 text-base font-semibold">{f.title}</h3>
      <p className="mt-1.5 text-sm text-muted">{f.description}</p>
      {f.points && (
        <ul className="mt-4 space-y-2">
          {f.points.map((p) => (
            <li key={p} className="flex gap-2 text-sm"><Check className="mt-0.5 size-4 shrink-0 text-ok" /><span>{p}</span></li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function LandingPage() {
  return (
    <div className="bg-bg">
      <LandingHeader />

      {/* Capa */}
      <section className="relative overflow-hidden bg-[#0b1430] text-white">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_15%_20%,rgba(79,124,255,0.35),transparent_45%),radial-gradient(circle_at_85%_80%,rgba(52,211,153,0.14),transparent_40%)]" />
        <div className="absolute inset-0 opacity-[0.07] [background-image:linear-gradient(white_1px,transparent_1px),linear-gradient(90deg,white_1px,transparent_1px)] [background-size:48px_48px]" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-16 px-4 pt-32 pb-24 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:px-8 lg:pt-40 lg:pb-32">
          <Reveal>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-white/80">
              <Sparkles className="size-3.5 text-[#7ea0ff]" /> Gestão completa para lojas de veículos
            </span>
            <h1 className="mt-6 text-4xl leading-[1.1] font-semibold tracking-tight sm:text-5xl lg:text-6xl">
              Compre melhor, venda mais e saiba <span className="bg-gradient-to-r from-[#7ea0ff] to-[#34d399] bg-clip-text text-transparent">quanto cada carro dá de lucro.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/70">
              A Lojist reúne avaliação por placa e FIPE, política de compra, estoque, vendas, financeiro e comissões em uma única plataforma — no computador da loja e no celular, no pátio.
            </p>
            <div className="mt-10 flex flex-wrap gap-3">
              <Link href="/login" className="inline-flex h-12 items-center gap-2 rounded-xl bg-white px-6 text-sm font-semibold text-[#0b1430] transition hover:bg-white/90">
                Entrar na plataforma <ArrowRight className="size-4" />
              </Link>
              <a href="#recursos" className="inline-flex h-12 items-center gap-2 rounded-xl border border-white/20 px-6 text-sm font-semibold text-white transition hover:bg-white/10">
                Conhecer os recursos
              </a>
            </div>
            <ul className="mt-10 grid max-w-lg grid-cols-1 gap-3 text-sm text-white/75 sm:grid-cols-2">
              {['Sem instalação', 'Feita para o celular', 'Dados isolados por loja', 'Permissões por função'].map((t) => (
                <li key={t} className="flex items-center gap-2"><CheckCircle2 className="size-4 text-[#34d399]" /> {t}</li>
              ))}
            </ul>
          </Reveal>
          <Reveal delay={150}><PhoneMock /></Reveal>
        </div>
        <a href="#destaques" className="absolute bottom-6 left-1/2 hidden -translate-x-1/2 text-white/50 hover:text-white lg:block" aria-label="Rolar para os destaques"><ChevronDown className="size-6 animate-bounce" /></a>
      </section>

      {/* Diferenciais */}
      <section id="destaques" className="relative z-10 mx-auto -mt-12 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {HIGHLIGHTS.map((h, i) => {
            const Icon = h.icon;
            return (
              <Reveal key={h.title} delay={i * 80}>
                <div className="h-full rounded-2xl border border-border bg-surface p-5 shadow-xl shadow-black/5">
                  <Icon className="size-6 text-brand" />
                  <p className="mt-3 font-semibold">{h.title}</p>
                  <p className="mt-1 text-sm text-muted">{h.description}</p>
                </div>
              </Reveal>
            );
          })}
        </div>
      </section>

      {/* Avaliação inteligente */}
      <section id="avaliacao" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-24 sm:px-6 lg:px-8 lg:py-32">
        <div className="grid items-center gap-16 lg:grid-cols-2">
          <Reveal>
            <SectionTitle center={false} eyebrow="Avaliação inteligente" title="Diante do carro, a resposta em segundos." description="Chega de calcular no papel ou de comprar no feeling. Você define a política da loja uma vez, e cada avaliação mostra se o preço cabe nela." />
            <ol className="mt-10 space-y-6">
              {EVALUATION_STEPS.map((s, i) => (
                <li key={s.title} className="flex gap-4">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand text-sm font-semibold text-brand-fg">{i + 1}</span>
                  <div>
                    <p className="font-semibold">{s.title}</p>
                    <p className="mt-1 text-sm text-muted">{s.description}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Reveal>
          <Reveal delay={120}>
            <div className="rounded-3xl border border-border bg-surface p-6 shadow-xl shadow-black/5 sm:p-8">
              <p className="text-sm font-semibold">Exemplo: política de R$ 5.000 abaixo da FIPE</p>
              <dl className="mt-6 divide-y divide-border text-sm">
                <div className="flex justify-between py-3"><dt className="text-muted">Valor FIPE</dt><dd className="tabular font-semibold">R$ 160.000,00</dd></div>
                <div className="flex justify-between py-3"><dt className="text-muted">Preço máximo da loja</dt><dd className="tabular font-semibold">R$ 155.000,00</dd></div>
              </dl>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-bad/20 bg-bad-soft p-4">
                  <p className="flex items-center gap-1.5 text-sm font-semibold text-bad"><XCircle className="size-4" /> Pedido R$ 158.000</p>
                  <p className="mt-2 text-xs text-muted">Fora da política</p>
                  <p className="text-xs text-muted">Faltam R$ 3.000 de negociação</p>
                </div>
                <div className="rounded-xl border border-ok/20 bg-ok-soft p-4">
                  <p className="flex items-center gap-1.5 text-sm font-semibold text-ok"><CheckCircle2 className="size-4" /> Negociado R$ 153.000</p>
                  <p className="mt-2 text-xs text-muted">Dentro da política</p>
                  <p className="text-xs text-muted">R$ 7.000 abaixo da FIPE</p>
                </div>
              </div>
              <p className="mt-6 text-xs text-muted">A avaliação indica se o preço atende à política definida pela sua loja. Não é garantia de lucro nem recomendação de investimento.</p>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Ciclo completo */}
      <section id="ciclo" className="scroll-mt-16 bg-[#0b1430] py-24 text-white lg:py-32">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Reveal><SectionTitle dark eyebrow="Operação completa" title="Do primeiro contato à comissão, tudo conectado." description="Cada etapa alimenta a próxima. O lead vira proposta, a compra gera a conta a pagar, a venda gera os recebíveis e a comissão, e o lucro de cada carro aparece sem planilha." /></Reveal>
          <div className="relative mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
            <div className="absolute top-7 right-[8%] left-[8%] hidden h-px bg-gradient-to-r from-transparent via-white/25 to-transparent lg:block" />
            {CYCLE.map((c, i) => {
              const Icon = c.icon;
              return (
                <Reveal key={c.title} delay={i * 90}>
                  <div className="relative text-center">
                    <div className="mx-auto grid size-14 place-items-center rounded-2xl border border-white/15 bg-[#121b3b] text-[#7ea0ff] shadow-lg"><Icon className="size-6" /></div>
                    <p className="mt-4 font-semibold">{c.title}</p>
                    <p className="mt-1 text-sm text-white/60">{c.description}</p>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* Recursos */}
      <section id="recursos" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-24 sm:px-6 lg:px-8 lg:py-32">
        <Reveal><SectionTitle eyebrow="Recursos" title="Tudo o que a sua loja precisa para operar." description="Uma plataforma única, pensada para a rotina de quem compra e vende veículos." /></Reveal>
        <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, i) => (
            <Reveal key={f.title} delay={(i % 3) * 80}><FeatureCard f={f} /></Reveal>
          ))}
        </div>
      </section>

      {/* Público */}
      <section className="border-y border-border bg-surface py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Reveal><SectionTitle eyebrow="Para quem é" title="Do pátio pequeno à rede de lojas." /></Reveal>
          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {AUDIENCES.map((a, i) => {
              const Icon = a.icon;
              return (
                <Reveal key={a.title} delay={i * 80}>
                  <div className="h-full rounded-2xl bg-surface-2 p-6">
                    <Icon className="size-6 text-brand" />
                    <p className="mt-4 text-lg font-semibold">{a.title}</p>
                    <p className="mt-2 text-sm text-muted">{a.description}</p>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* Segurança */}
      <section id="seguranca" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-24 sm:px-6 lg:px-8 lg:py-32">
        <div className="grid gap-12 lg:grid-cols-[1fr_1.4fr] lg:items-center">
          <Reveal><SectionTitle center={false} eyebrow="Confiança" title="Seus dados protegidos e sob controle." description="Cada loja é uma empresa independente dentro da plataforma. O proprietário decide quem vê o quê, e as operações sensíveis ficam registradas." /></Reveal>
          <div className="grid gap-4 sm:grid-cols-2">
            {TRUST.map((t, i) => {
              const Icon = t.icon;
              return (
                <Reveal key={t.title} delay={i * 80}>
                  <div className="h-full rounded-2xl border border-border bg-surface p-5">
                    <Icon className="size-5 text-ok" />
                    <p className="mt-3 font-semibold">{t.title}</p>
                    <p className="mt-1 text-sm text-muted">{t.description}</p>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* Em breve */}
      <section className="bg-surface-2 py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Reveal><SectionTitle eyebrow="Em evolução constante" title="O que vem por aí" description="A Lojist está sempre ganhando recursos novos. Estes estão em desenvolvimento." /></Reveal>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {COMING_SOON.map((c, i) => {
              const Icon = c.icon;
              return (
                <Reveal key={c.title} delay={(i % 3) * 80}>
                  <div className="flex h-full gap-4 rounded-2xl border border-dashed border-border bg-surface p-5">
                    <Icon className="mt-0.5 size-5 shrink-0 text-muted" />
                    <div>
                      <p className="font-semibold">{c.title} <span className="ml-1 rounded-full bg-brand-soft px-2 py-0.5 align-middle text-[10px] font-semibold text-brand uppercase">Em breve</span></p>
                      <p className="mt-1 text-sm text-muted">{c.description}</p>
                    </div>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* Dúvidas */}
      <section id="duvidas" className="mx-auto max-w-3xl scroll-mt-20 px-4 py-24 sm:px-6 lg:py-32">
        <Reveal><SectionTitle eyebrow="Dúvidas frequentes" title="Perguntas que os lojistas fazem" /></Reveal>
        <div className="mt-12 divide-y divide-border rounded-2xl border border-border bg-surface">
          {FAQ.map((f) => (
            <details key={f.q} className="group px-6 py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                {f.q}
                <ChevronDown className="size-5 shrink-0 text-muted transition group-open:rotate-180" />
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-muted">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Chamada final */}
      <section className="px-4 pb-24 sm:px-6 lg:px-8">
        <Reveal>
          <div className="relative mx-auto max-w-5xl overflow-hidden rounded-3xl bg-[#0b1430] px-6 py-16 text-center text-white sm:px-16">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_0%,rgba(79,124,255,0.4),transparent_55%)]" />
            <div className="relative">
              <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Pronto para profissionalizar a sua loja?</h2>
              <p className="mx-auto mt-4 max-w-xl text-white/70">Avaliação, estoque, vendas, financeiro e comissões trabalhando juntos, do primeiro contato com o carro até o lucro no caixa.</p>
              <Link href="/login" className="mt-8 inline-flex h-12 items-center gap-2 rounded-xl bg-white px-6 text-sm font-semibold text-[#0b1430] transition hover:bg-white/90">
                Entrar na plataforma <ArrowRight className="size-4" />
              </Link>
            </div>
          </div>
        </Reveal>
      </section>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-muted sm:flex-row sm:px-6 lg:px-8">
          <Logo />
          <p>© {new Date().getFullYear()} Ralyze Tech Ltda. Todos os direitos reservados.</p>
        </div>
      </footer>
    </div>
  );
}

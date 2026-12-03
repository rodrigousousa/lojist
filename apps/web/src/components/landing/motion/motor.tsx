'use client';

import { useEffect } from 'react';
import Lenis from 'lenis';

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

/**
 * Motor de movimento da landing. Um único requestAnimationFrame roda o Lenis
 * e lê a rolagem (linha do fluxo, nav e barra). Entradas de texto por
 * IntersectionObserver (uma vez, por tempo). Tudo é desfeito ao desmontar.
 */
export function Motor() {
  useEffect(() => {
    const html = document.documentElement;
    const raiz = document.querySelector<HTMLElement>('.lj');
    if (!raiz) return;
    const reduzir = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const toque = window.matchMedia('(hover: none)').matches;
    html.classList.add('lj-html');
    const limpezas: (() => void)[] = [];

    // ---------- Pronta: hero aparece quando as fontes chegam (teto 1,2 s) ----------
    let pronta = false;
    const marcarPronta = () => {
      if (pronta) return;
      pronta = true;
      raiz.classList.add('pronta');
      raiz.querySelectorAll('[data-hero]').forEach((el) => el.classList.add('is-in'));
      ajustarTextos();
    };
    const tetoFonte = window.setTimeout(marcarPronta, 1200);
    document.fonts?.ready.then(() => { clearTimeout(tetoFonte); marcarPronta(); });
    limpezas.push(() => clearTimeout(tetoFonte));

    // ---------- Revelar uma vez ----------
    const io = new IntersectionObserver(
      (entradas) => {
        for (const e of entradas) {
          if (!e.isIntersecting) continue;
          e.target.classList.add('is-in');
          io.unobserve(e.target);
          if (e.target.classList.contains('lj-num')) desfocar(e.target as HTMLElement);
        }
      },
      { threshold: 0.15, rootMargin: '0px 0px -6% 0px' },
    );
    raiz.querySelectorAll('[data-revelar]:not([data-hero])').forEach((el) => io.observe(el));
    limpezas.push(() => io.disconnect());

    // ---------- Números: desfoque só na horizontal, de 70 a 0 ----------
    function desfocar(el: HTMLElement) {
      const blur = el.querySelector<SVGFEGaussianBlurElement>('feGaussianBlur');
      if (!blur || reduzir) return blur?.setAttribute('stdDeviation', '0 0');
      const t0 = performance.now();
      const quadro = (t: number) => {
        const k = clamp((t - t0) / 1150);
        blur.setAttribute('stdDeviation', `${(70 * (1 - easeOut(k))).toFixed(2)} 0`);
        if (k < 1) requestAnimationFrame(quadro);
      };
      requestAnimationFrame(quadro);
    }

    // ---------- Textos gigantes ajustados à largura ----------
    function ajustarTextos() {
      raiz!.querySelectorAll<HTMLElement>('[data-fit]').forEach((el) => {
        const tipo = el.dataset.fit;
        const largura = (el.parentElement?.clientWidth ?? window.innerWidth) * (tipo === 'gigante' ? 1 : 0.98);
        el.style.fontSize = '100px';
        const w = el.scrollWidth || 1;
        let tam = (largura / w) * 100;
        if (tipo === 'fecho') tam = window.innerWidth < 860 ? 64 : Math.min(tam, window.innerHeight * 0.2);
        el.style.fontSize = `${tam}px`;
      });
    }
    const aoRedimensionar = () => ajustarTextos();
    window.addEventListener('resize', aoRedimensionar);
    limpezas.push(() => window.removeEventListener('resize', aoRedimensionar));
    // a placa do fecho muda quando o visitante digita: reajusta
    const mo = new MutationObserver(() => ajustarTextos());
    raiz.querySelectorAll('[data-fit]').forEach((el) => mo.observe(el, { childList: true, subtree: true, characterData: true }));
    limpezas.push(() => mo.disconnect());

    // ---------- Lenis (roda do mouse) ----------
    let lenis: Lenis | null = null;
    if (!reduzir && !toque) {
      lenis = new Lenis({ smoothWheel: true, anchors: { offset: -80 }, lerp: 0.1 });
      limpezas.push(() => lenis?.destroy());
    }

    // ---------- Nav, fluxo e barra num laço só ----------
    const nav = raiz.querySelector<HTMLElement>('[data-nav]');
    const fluxo = raiz.querySelector<HTMLElement>('[data-fluxo]');
    const itensFluxo = fluxo ? Array.from(fluxo.querySelectorAll<HTMLElement>('.lj-fluxo__item')) : [];
    const barra = raiz.querySelector<HTMLElement>('[data-barra]');
    const polegar = barra?.querySelector<HTMLElement>('.lj-barra__polegar') ?? null;
    let ultimoY = window.scrollY;
    let acumulado = 0;
    let barraTimer: number | undefined;
    let raf = 0;

    const laco = (t: number) => {
      lenis?.raf(t);
      const y = window.scrollY;
      const vh = window.innerHeight;
      const dy = y - ultimoY;

      if (dy !== 0) {
        html.classList.add('is-scrolling');
        // nav some ao descer 12 px e volta ao subir 24 px
        acumulado = Math.sign(dy) === Math.sign(acumulado) ? acumulado + dy : dy;
        if (nav) {
          if (acumulado > 12 && y > 120) nav.classList.add('escondida');
          if (acumulado < -24 || y < 40) nav.classList.remove('escondida');
          nav.classList.toggle('solida', y > vh * 0.6);
        }
        if (barra) {
          barra.classList.add('ativa');
          clearTimeout(barraTimer);
          barraTimer = window.setTimeout(() => barra.classList.remove('ativa'), 900);
        }
      }
      ultimoY = y;

      // linha do fluxo: única coisa dirigida pela rolagem
      if (fluxo) {
        const r = fluxo.getBoundingClientRect();
        const vertical = window.innerWidth < 860;
        const p = reduzir ? 1 : vertical ? clamp((vh * 0.6 - r.top) / r.height) : clamp((vh * 0.78 - r.top) / (vh * 0.55));
        fluxo.style.setProperty('--p', p.toFixed(4));
        itensFluxo.forEach((it, i) => {
          const pos = vertical ? it.offsetTop / r.height : i / Math.max(1, itensFluxo.length - 1);
          it.classList.toggle('on', p > 0 && p + 0.001 >= pos);
          it.querySelector('.lj-ponto')?.classList.toggle('aceso', p > 0 && p + 0.001 >= pos);
        });
      }

      // barra de rolagem própria
      if (polegar) {
        const doc = document.documentElement.scrollHeight;
        const altura = Math.max(40, (vh / doc) * vh);
        polegar.style.height = `${altura}px`;
        polegar.style.top = `${(y / Math.max(1, doc - vh)) * (vh - altura)}px`;
      }
      raf = requestAnimationFrame(laco);
    };
    raf = requestAnimationFrame(laco);
    limpezas.push(() => cancelAnimationFrame(raf));

    // hover desligado enquanto rola; volta no primeiro movimento real do mouse
    const aoMover = () => html.classList.remove('is-scrolling');
    window.addEventListener('mousemove', aoMover, { passive: true });
    limpezas.push(() => window.removeEventListener('mousemove', aoMover));

    // arrastar a barra e clicar no trilho
    if (barra && polegar) {
      const irPara = (clientY: number) => {
        const doc = document.documentElement.scrollHeight;
        const alvo = (clientY / window.innerHeight) * (doc - window.innerHeight);
        lenis ? lenis.scrollTo(alvo, { immediate: true }) : window.scrollTo(0, alvo);
      };
      const down = (e: PointerEvent) => {
        e.preventDefault();
        irPara(e.clientY);
        const move = (ev: PointerEvent) => irPara(ev.clientY);
        const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
      };
      barra.addEventListener('pointerdown', down);
      limpezas.push(() => barra.removeEventListener('pointerdown', down));
    }

    // toque: .is-toque 70 ms depois, some 260 ms depois de soltar (cancelado ao arrastar 8 px)
    let toqueT: number | undefined;
    let inicio: { x: number; y: number } | null = null;
    const ts = (e: TouchEvent) => {
      inicio = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      toqueT = window.setTimeout(() => html.classList.add('is-toque'), 70);
    };
    const tm = (e: TouchEvent) => {
      if (inicio && Math.hypot(e.touches[0].clientX - inicio.x, e.touches[0].clientY - inicio.y) > 8) {
        clearTimeout(toqueT);
        html.classList.remove('is-toque');
      }
    };
    const te = () => {
      clearTimeout(toqueT);
      window.setTimeout(() => html.classList.remove('is-toque'), 260);
    };
    window.addEventListener('touchstart', ts, { passive: true });
    window.addEventListener('touchmove', tm, { passive: true });
    window.addEventListener('touchend', te, { passive: true });
    limpezas.push(() => {
      window.removeEventListener('touchstart', ts);
      window.removeEventListener('touchmove', tm);
      window.removeEventListener('touchend', te);
    });

    return () => {
      limpezas.forEach((f) => f());
      clearTimeout(barraTimer);
      html.classList.remove('lj-html', 'is-scrolling', 'is-toque', 'lenis', 'lenis-smooth');
    };
  }, []);

  return null;
}

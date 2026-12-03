'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth';
import { NAV } from '../landing-content';
import { Pilula } from './ui';

/** Nav fixa: "Entrar" leva ao login existente (ou ao painel, se já houver sessão). */
export function Nav() {
  const { session } = useAuth();
  const [aberto, setAberto] = useState(false);
  const entrar = session ? (session.user.platformRole === 'SUPER_ADMIN' ? '/plataforma' : '/painel') : '/login';
  const rotulo = session ? 'Acessar painel' : 'Entrar';

  useEffect(() => {
    if (!aberto) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setAberto(false);
    window.addEventListener('keydown', esc);
    document.documentElement.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', esc); document.documentElement.style.overflow = ''; };
  }, [aberto]);

  return (
    <>
      <header className="lj-nav" data-nav>
        <nav className="lj-nav__links" aria-label="Seções">
          {NAV.map((n) => <a key={n.href} href={n.href} className="lj-link">{n.label}</a>)}
        </nav>
        <Link href="/" className="lj-marca" aria-label="Lojist — início">Lojist</Link>
        <div className="lj-nav__dir">
          <Link href={entrar} className="lj-link">{rotulo}</Link>
          <a href="#interesse" className="lj-link lj-so-desktop">Falar com vendas</a>
          <button className={`lj-menu-btn${aberto ? ' aberto' : ''}`} onClick={() => setAberto((a) => !a)} aria-expanded={aberto} aria-controls="lj-menu">
            {aberto ? 'Fechar' : 'Menu'}
          </button>
        </div>
      </header>
      <div id="lj-menu" className={`lj-menu${aberto ? ' aberto' : ''}`} aria-hidden={!aberto}>
        <ul>
          {NAV.map((n, i) => (
            <li key={n.href}><a href={n.href} style={{ ['--i' as string]: i }} onClick={() => setAberto(false)} tabIndex={aberto ? 0 : -1}>{n.label}</a></li>
          ))}
        </ul>
        <div className="lj-acoes">
          <Pilula href={entrar} contorno>{rotulo}</Pilula>
          <Pilula href="#interesse" onClick={() => setAberto(false)}>Falar com vendas</Pilula>
        </div>
      </div>
    </>
  );
}

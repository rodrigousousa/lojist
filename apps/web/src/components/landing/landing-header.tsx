'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, Menu, X } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { Logo } from '@/components/logo';
import { ThemeToggle } from '@/lib/theme';
import { cn } from '@/lib/cn';

const NAV = [
  { href: '#recursos', label: 'Recursos' },
  { href: '#avaliacao', label: 'Avaliação' },
  { href: '#ciclo', label: 'Operação completa' },
  { href: '#seguranca', label: 'Segurança' },
  { href: '#duvidas', label: 'Dúvidas' },
];

/** Topo da apresentação: transparente sobre a capa e sólido ao rolar. Botão Entrar sempre no canto superior direito. */
export function LandingHeader() {
  const { session } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const loggedIn = !!session;
  const target = session?.user.platformRole === 'SUPER_ADMIN' ? '/plataforma' : '/painel';
  const solid = scrolled || open;

  return (
    <header className={cn('fixed inset-x-0 top-0 z-50 transition-colors duration-300', solid ? 'border-b border-border bg-surface/90 text-fg backdrop-blur' : 'text-white')}>
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4 sm:px-6 lg:px-8">
        <Link href="/" aria-label="Lojist — início"><Logo className={solid ? '' : 'text-white'} /></Link>
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Seções">
          {NAV.map((n) => (
            <a key={n.href} href={n.href} className={cn('rounded-lg px-3 py-2 text-sm transition-colors', solid ? 'text-muted hover:text-fg' : 'text-white/75 hover:text-white')}>{n.label}</a>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle className={cn('hidden rounded-lg p-2 sm:block', solid ? 'text-muted hover:bg-surface-2' : 'text-white/80 hover:bg-white/10')} />
          <Link
            href={loggedIn ? target : '/login'}
            className={cn(
              'inline-flex h-10 items-center gap-2 rounded-lg px-4 text-sm font-semibold transition',
              solid ? 'bg-brand text-brand-fg hover:brightness-110' : 'bg-white text-[#0b1430] hover:bg-white/90',
            )}
          >
            {loggedIn ? 'Acessar painel' : 'Entrar'} <ArrowRight className="size-4" />
          </Link>
          <button onClick={() => setOpen((o) => !o)} className={cn('rounded-lg p-2 lg:hidden', solid ? 'text-muted' : 'text-white')} aria-label={open ? 'Fechar menu' : 'Abrir menu'} aria-expanded={open}>
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>
      {open && (
        <nav className="border-t border-border bg-surface px-4 py-3 lg:hidden" aria-label="Seções">
          {NAV.map((n) => (
            <a key={n.href} href={n.href} onClick={() => setOpen(false)} className="block rounded-lg px-3 py-2.5 text-sm text-fg hover:bg-surface-2">{n.label}</a>
          ))}
        </nav>
      )}
    </header>
  );
}

/** Revela os blocos suavemente ao entrarem na tela (respeita "reduzir movimento"). */
export function Reveal({ children, className, delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return setShown(true);
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (setShown(true), io.disconnect()), { threshold: 0.12 });
    io.observe(el);
    return () => io.disconnect();
  }, [el]);
  return (
    <div ref={setEl} style={{ transitionDelay: `${delay}ms` }} className={cn('transition-all duration-700 ease-out', shown ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0', className)}>
      {children}
    </div>
  );
}

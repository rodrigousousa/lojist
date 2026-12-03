'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { LogOut } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { ThemeToggle } from '@/lib/theme';
import { cn } from '@/lib/cn';
import { Logo } from '@/components/logo';
import { Badge, Spinner } from '@/components/ui';

const NAV = [
  { href: '/plataforma', label: 'Empresas' },
  { href: '/plataforma/planos', label: 'Planos' },
];

/** Área do Super Administrador da Ralyze Tech — separada da gestão das concessionárias. */
export default function PlatformLayout({ children }: { children: ReactNode }) {
  const { session, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (loading) return;
    if (!session) router.replace('/login');
    else if (session.user.platformRole !== 'SUPER_ADMIN') router.replace('/painel');
  }, [session, loading, router]);

  if (loading || session?.user.platformRole !== 'SUPER_ADMIN') return <div className="grid min-h-dvh place-items-center"><Spinner /></div>;

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-border bg-surface/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-6 px-4 sm:px-6 lg:px-8">
          <Logo />
          <Badge tone="warn">Plataforma · Ralyze Tech</Badge>
          <nav className="flex gap-1">
            {NAV.map((n) => {
              const active = n.href === '/plataforma' ? pathname === n.href || pathname.startsWith('/plataforma/empresas') : pathname.startsWith(n.href);
              return <Link key={n.href} href={n.href} className={cn('rounded-lg px-3 py-1.5 text-sm', active ? 'bg-surface-2 font-medium' : 'text-muted hover:text-fg')}>{n.label}</Link>;
            })}
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <span className="mr-2 hidden text-sm text-muted sm:inline">{session.user.name}</span>
            <ThemeToggle className="rounded-lg p-2 text-muted hover:bg-surface-2" />
            <button onClick={logout} className="rounded-lg p-2 text-muted hover:bg-surface-2" aria-label="Sair"><LogOut className="size-4" /></button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">{children}</main>
    </div>
  );
}

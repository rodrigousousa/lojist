'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { BadgeDollarSign, BarChart3, Building2, Car, ClipboardCheck, Coins, Contact, Handshake, History, Kanban, KeyRound, Landmark, LogOut, Menu, Percent, Plus, Store, Users, X, type LucideIcon } from 'lucide-react';
import { PERMISSIONS, type Permission } from '@lojist/shared';
import { useAuth } from '@/lib/auth';
import { ThemeToggle } from '@/lib/theme';
import { cn } from '@/lib/cn';
import { Logo } from './logo';
import { Notice } from './ui';

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  permission?: Permission;
}

const MAIN: NavItem[] = [
  { href: '/painel', label: 'Painel', icon: BarChart3, permission: PERMISSIONS.DASHBOARD_VIEW },
  { href: '/avaliacoes', label: 'Avaliações', icon: ClipboardCheck, permission: PERMISSIONS.EVALUATIONS_CREATE },
  { href: '/estoque', label: 'Estoque', icon: Car, permission: PERMISSIONS.INVENTORY_VIEW },
  { href: '/crm', label: 'CRM e funil', icon: Kanban, permission: PERMISSIONS.CRM_ACCESS },
  { href: '/vendas', label: 'Vendas', icon: Handshake, permission: PERMISSIONS.SALES_CREATE },
  { href: '/clientes', label: 'Clientes', icon: Contact, permission: PERMISSIONS.CUSTOMERS_VIEW },
  { href: '/financeiro', label: 'Financeiro', icon: Landmark, permission: PERMISSIONS.FINANCE_VIEW },
  { href: '/comissoes', label: 'Comissões', icon: Coins },
];

const SETTINGS: NavItem[] = [
  { href: '/configuracoes/politica', label: 'Política de compra', icon: Percent, permission: PERMISSIONS.POLICY_VIEW },
  { href: '/configuracoes/comissoes', label: 'Regras de comissão', icon: BadgeDollarSign, permission: PERMISSIONS.COMMISSIONS_MANAGE },
  { href: '/configuracoes/usuarios', label: 'Usuários', icon: Users, permission: PERMISSIONS.USERS_VIEW },
  { href: '/configuracoes/funcoes', label: 'Funções e permissões', icon: KeyRound, permission: PERMISSIONS.ROLES_MANAGE },
  { href: '/configuracoes/filiais', label: 'Filiais', icon: Store, permission: PERMISSIONS.BRANCHES_MANAGE },
  { href: '/configuracoes/empresa', label: 'Empresa', icon: Building2, permission: PERMISSIONS.COMPANY_SETTINGS },
  { href: '/auditoria', label: 'Auditoria', icon: History, permission: PERMISSIONS.AUDIT_VIEW },
];

function NavLink({ item, onClick }: { item: NavItem; onClick?: () => void }) {
  const pathname = usePathname();
  const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      onClick={onClick}
      className={cn(
        'flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors',
        active ? 'bg-brand-soft font-medium text-brand' : 'text-muted hover:bg-surface-2 hover:text-fg',
      )}
    >
      <Icon className="size-4 shrink-0" />
      {item.label}
    </Link>
  );
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { session, can, logout } = useAuth();
  const main = MAIN.filter((i) => !i.permission || can(i.permission));
  const settings = SETTINGS.filter((i) => !i.permission || can(i.permission));
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center px-5">
        <Logo />
      </div>
      <div className="px-3 pb-2">
        <div className="rounded-lg border border-border bg-surface-2 px-3 py-2">
          <p className="truncate text-sm font-medium">{session?.company?.name}</p>
          <p className="text-xs text-muted">Plano {session?.company?.plan.name}</p>
        </div>
      </div>
      {can(PERMISSIONS.EVALUATIONS_CREATE) && (
        <div className="px-3 py-2">
          <Link href="/avaliacoes/nova" onClick={onNavigate} className="flex h-10 items-center justify-center gap-2 rounded-lg bg-brand text-sm font-medium text-brand-fg hover:brightness-110">
            <Plus className="size-4" /> Nova avaliação
          </Link>
        </div>
      )}
      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-3">
        <div className="space-y-0.5">{main.map((i) => <NavLink key={i.href} item={i} onClick={onNavigate} />)}</div>
        {settings.length > 0 && (
          <div>
            <p className="px-3 pb-2 text-[11px] font-semibold tracking-wide text-muted uppercase">Configurações</p>
            <div className="space-y-0.5">{settings.map((i) => <NavLink key={i.href} item={i} onClick={onNavigate} />)}</div>
          </div>
        )}
      </nav>
      <div className="border-t border-border p-3">
        <div className="flex items-center gap-3 px-2 py-1.5">
          <div className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-soft text-xs font-semibold text-brand">
            {session?.user.name.split(' ').map((p) => p[0]).slice(0, 2).join('')}
          </div>
          <Link href="/conta" onClick={onNavigate} className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{session?.user.name}</p>
            <p className="truncate text-xs text-muted">{session?.user.role?.name}</p>
          </Link>
          <ThemeToggle className="rounded-lg p-2 text-muted hover:bg-surface-2 hover:text-fg" />
          <button onClick={logout} className="rounded-lg p-2 text-muted hover:bg-surface-2 hover:text-fg" aria-label="Sair" title="Sair">
            <LogOut className="size-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const { session } = useAuth();
  const sub = session?.company?.subscription;

  return (
    <div className="min-h-dvh lg:pl-64">
      <aside className="fixed inset-y-0 left-0 hidden w-64 border-r border-border bg-surface lg:block">
        <Sidebar />
      </aside>

      {/* Mobile */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-surface/90 px-4 backdrop-blur lg:hidden">
        <Logo />
        <button onClick={() => setOpen(true)} className="rounded-lg p-2 text-muted hover:bg-surface-2" aria-label="Abrir menu">
          <Menu className="size-5" />
        </button>
      </header>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85%] bg-surface shadow-xl">
            <button onClick={() => setOpen(false)} className="absolute top-4 right-3 rounded-lg p-2 text-muted hover:bg-surface-2" aria-label="Fechar menu">
              <X className="size-5" />
            </button>
            <Sidebar onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {sub?.message && (
          <div className="mb-6">
            <Notice tone={sub.canOperate ? 'warn' : 'bad'} title={sub.canOperate ? 'Atenção' : 'Acesso bloqueado'}>{sub.message}</Notice>
          </div>
        )}
        {children}
      </main>
    </div>
  );
}

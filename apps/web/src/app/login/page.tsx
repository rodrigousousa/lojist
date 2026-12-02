'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { ShieldCheck, ScanLine, Gauge } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/api';
import { Button, Field, Input, Notice } from '@/components/ui';
import { Logo } from '@/components/logo';
import { ThemeToggle } from '@/lib/theme';

export default function LoginPage() {
  const { login, session, loading } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && session) router.replace(session.user.platformRole === 'SUPER_ADMIN' ? '/plataforma' : '/painel');
  }, [session, loading, router]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_minmax(480px,560px)]">
      <aside className="relative hidden overflow-hidden bg-[#0b1430] p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(79,124,255,0.35),transparent_45%),radial-gradient(circle_at_80%_90%,rgba(52,211,153,0.15),transparent_40%)]" />
        <div className="relative">
          <Logo className="text-white" />
        </div>
        <div className="relative max-w-lg">
          <h1 className="text-4xl font-semibold leading-tight tracking-tight">A operação da sua loja de veículos em um só lugar.</h1>
          <p className="mt-4 text-base text-white/70">Avalie compras com base na FIPE e na política da sua loja, controle o estoque e acompanhe os resultados.</p>
          <ul className="mt-10 space-y-4 text-sm text-white/80">
            <li className="flex items-center gap-3"><ScanLine className="size-5 text-[#7ea0ff]" /> Avaliação rápida por placa e tabela FIPE</li>
            <li className="flex items-center gap-3"><Gauge className="size-5 text-[#7ea0ff]" /> Política de compra definida pelo proprietário</li>
            <li className="flex items-center gap-3"><ShieldCheck className="size-5 text-[#7ea0ff]" /> Permissões por função e histórico de auditoria</li>
          </ul>
        </div>
        <p className="relative text-xs text-white/50">© {new Date().getFullYear()} Ralyze Tech Ltda.</p>
      </aside>

      <main className="relative flex items-center justify-center p-6 sm:p-10">
        <ThemeToggle className="absolute top-5 right-5 rounded-lg p-2 text-muted hover:bg-surface-2" />
        <div className="w-full max-w-sm">
          <Logo className="mb-10 lg:hidden" />
          <h2 className="text-2xl font-semibold tracking-tight">Entrar</h2>
          <p className="mt-1 text-sm text-muted">Acesse com o e-mail cadastrado pela sua empresa.</p>
          <form onSubmit={submit} className="mt-8 space-y-4">
            {error && <Notice tone="bad">{error}</Notice>}
            <Field label="E-mail">
              <Input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@suaempresa.com.br" />
            </Field>
            <Field label="Senha">
              <Input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            </Field>
            <Button type="submit" className="w-full" loading={submitting}>Entrar</Button>
          </form>
        </div>
      </main>
    </div>
  );
}

'use client';

import { useEffect, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { AppShell } from '@/components/app-shell';
import { Spinner } from '@/components/ui';

export default function TenantLayout({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!session) router.replace('/login');
    else if (session.user.platformRole === 'SUPER_ADMIN') router.replace('/plataforma');
  }, [session, loading, router]);

  if (loading || !session || !session.company) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <Spinner />
      </div>
    );
  }
  return <AppShell>{children}</AppShell>;
}

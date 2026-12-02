'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { Spinner } from '@/components/ui';

export default function Home() {
  const { session, loading } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (loading) return;
    if (!session) router.replace('/login');
    else router.replace(session.user.platformRole === 'SUPER_ADMIN' ? '/plataforma' : '/painel');
  }, [session, loading, router]);
  return (
    <div className="grid min-h-dvh place-items-center">
      <Spinner />
    </div>
  );
}

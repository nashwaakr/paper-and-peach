'use client';
import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, Lock } from 'lucide-react';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';

function AdminLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get('next') || '/admin';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!email.trim() || !password) {
      setError('Masukkan email dan kata sandi admin.');
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (signInError) {
        setError(
          signInError.message.toLowerCase().includes('invalid')
            ? 'Email atau kata sandi admin tidak sesuai.'
            : signInError.message
        );
        return;
      }

      const safeNext = nextPath.startsWith('/admin') ? nextPath : '/admin';
      router.replace(safeNext);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Tidak dapat terhubung ke layanan autentikasi Supabase.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-[100dvh] bg-[var(--paper)] text-[var(--ink)] flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs font-medium text-[var(--mute)] hover:text-[var(--ink)] mb-8 min-h-[44px]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Kembali ke Beranda</span>
        </Link>

        <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[20px] p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4 pb-6 mb-6 border-b border-[var(--line)]">
            <div>
              <p className="font-heading font-bold text-[22px] leading-[0.88] tracking-[-0.04em] text-[var(--ink)]">
                <span className="block">Paper</span>
                <span className="block">and Peach</span>
              </p>
              <h1 className="font-heading font-semibold text-2xl tracking-[-0.04em] text-[var(--ink)] mt-5">
                Masuk Panel Admin
              </h1>
              <p className="text-sm text-[var(--mute)] mt-1">
                Kelola pesanan masuk dan katalog desain orisinal brand.
              </p>
            </div>
            <span
              aria-hidden="true"
              className="w-10 h-10 rounded-full bg-[var(--paper)] border border-[var(--line)] flex items-center justify-center shrink-0"
            >
              <Lock className="w-4 h-4 text-[var(--ink)]" />
            </span>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
            <Input
              label="Email Admin"
              type="email"
              autoComplete="email"
              placeholder="admin@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={submitting}
              required
            />

            <Input
              label="Kata Sandi"
              type="password"
              autoComplete="current-password"
              placeholder="Masukkan kata sandi"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={submitting}
              required
            />

            {error && (
              <div
                role="alert"
                className="rounded-[12px] bg-[#F3DCDC] border border-[#B91C1C]/35 px-4 py-3 text-xs font-medium text-[var(--ink)]"
              >
                {error}
              </div>
            )}

            <Button type="submit" variant="primary" className="w-full mt-2" disabled={submitting}>
              {submitting ? 'Memeriksa sesi...' : 'Masuk ke Dashboard'}
            </Button>
          </form>

          <p className="text-xs text-[var(--mute)] mt-6 leading-relaxed">
            Akun admin dibuat langsung melalui dashboard Supabase Authentication (Users).
          </p>
        </div>
      </div>
    </main>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense fallback={<div className="min-h-[100dvh] bg-[var(--paper)]" />}>
      <AdminLoginForm />
    </Suspense>
  );
}

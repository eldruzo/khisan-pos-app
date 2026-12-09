'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, EyeSlash, SignIn } from '@phosphor-icons/react';
import { useHasHydrated } from '@/components/providers';
import { useSession } from '@/lib/stores';
import { homeFor, login } from '@/lib/repo/auth';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';
import { Logo } from '@/components/shell/Logo';

export default function LoginPage() {
  const router = useRouter();
  const ready = useHasHydrated();
  const session = useSession((s) => s.session);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (ready && session) router.replace(homeFor(session.role));
  }, [ready, session, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    const res = await login(username, password);
    setBusy(false);
    if (!res.ok) { setError(res.error); return; }
    router.replace(homeFor(res.role));
  }

  return (
    <main className="min-h-dvh grid lg:grid-cols-[1fr_minmax(0,34rem)] bg-bg">
      <section className="hidden lg:flex flex-col justify-between bg-accent p-12 text-on-accent">
        <Logo inverted />
        <div>
          <p className="text-[2.25rem] font-bold leading-[1.15] max-w-md">Kasir, stok, dan pembukuan Resto Khisan dalam satu tempat.</p>
          <p className="mt-4 max-w-md text-on-accent/80">Setiap pesanan langsung mengurangi bahan baku dan tercatat di laporan.</p>
        </div>
        <p className="text-sm text-on-accent/70">Resto Khisan POS</p>
      </section>

      <section className="flex flex-col justify-center px-5 py-10 sm:px-12">
        <div className="mx-auto w-full max-w-sm">
          <div className="mb-10 lg:hidden"><Logo /></div>
          <h1 className="text-2xl font-bold">Masuk</h1>
          <p className="mt-1 text-sm text-muted">Gunakan akun yang diberikan admin.</p>

          <form onSubmit={submit} className="mt-8 flex flex-col gap-5" noValidate>
            <Field label="Username" htmlFor="username">
              <Input id="username" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="contoh: kasir" />
            </Field>
            <Field label="Password" htmlFor="password">
              <div className="relative">
                <Input id="password" type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" className="pr-11" />
                <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? 'Sembunyikan password' : 'Tampilkan password'} className="absolute right-1 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:text-ink cursor-pointer">
                  {show ? <EyeSlash size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </Field>
            {error && <p role="alert" className="rounded-[var(--radius-ctl)] bg-out-soft px-3 py-2.5 text-sm font-medium text-out">{error}</p>}
            <Button type="submit" variant="primary" size="lg" block disabled={busy || !ready} icon={<SignIn size={20} />}>
              {busy ? 'Memeriksa akun...' : 'Masuk'}
            </Button>
          </form>
        </div>
      </section>
    </main>
  );
}

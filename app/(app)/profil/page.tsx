'use client';
import { useEffect, useState } from 'react';
import { Desktop, Moon, Sun, UserCircle } from '@phosphor-icons/react';
import { usePrefs, useSession, useUsers, type ThemePref } from '@/lib/stores';
import { hashPassword, newSalt, verifyPassword } from '@/lib/crypto';
import { logActivity } from '@/lib/repo/logs';
import { tanggalJam } from '@/lib/format';
import { Button } from '@/components/ui/Button';
import { Field, Input, Segmented } from '@/components/ui/Field';
import { Badge, ImagePicker, PageHeader, Panel } from '@/components/ui/misc';
import { toast } from '@/components/ui/Toast';

export default function ProfilPage() {
  const session = useSession((s) => s.session)!;
  const user = useUsers((s) => s.items.find((u) => u.id === session.userId));
  const theme = usePrefs((s) => s.theme);
  const setTheme = usePrefs((s) => s.setTheme);
  const [name, setName] = useState('');
  const [oldPw, setOldPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (user) setName(user.name); }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!user) return <p className="text-sm text-muted">Akun tidak ditemukan.</p>;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    const errs: Record<string, string> = {};
    if (!name.trim()) errs.name = 'Nama wajib diisi.';
    const changingPw = !!(oldPw || newPw || confirm);
    if (changingPw) {
      if (!(await verifyPassword(oldPw, user.salt, user.passwordHash))) errs.oldPw = 'Password lama salah.';
      if (newPw.length < 8) errs.newPw = 'Password baru minimal 8 karakter.';
      else if (newPw !== confirm) errs.confirm = 'Konfirmasi password tidak cocok.';
    }
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    const patch: Partial<typeof user> = { name: name.trim() };
    if (changingPw) { const salt = newSalt(); patch.salt = salt; patch.passwordHash = await hashPassword(newPw, salt); }
    useUsers.getState().update(user.id, patch);
    useSession.getState().setSession({ ...session, name: name.trim() });
    if (changingPw) logActivity('SISTEM', 'Ganti password', `${user.username} mengganti password`);
    setOldPw(''); setNewPw(''); setConfirm(''); setBusy(false);
    toast.success('Profil tersimpan.');
  }

  return (
    <>
      <PageHeader title="Profil Saya" subtitle="Ubah foto, nama dan password akun Anda." />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Panel className="p-5 sm:p-6">
          <form onSubmit={save} className="flex flex-col gap-5" noValidate>
            <ImagePicker value={user.photo} label="Foto profil" fallback={<UserCircle size={32} />}
              onChange={(photo) => { useUsers.getState().update(user.id, { photo }); toast.success('Foto profil tersimpan.'); }} />
            <Field label="Nama lengkap" htmlFor="p-name" required error={errors.name}><Input id="p-name" value={name} onChange={(e) => setName(e.target.value)} /></Field>
            <Field label="Username" htmlFor="p-un" hint="Username tidak bisa diubah."><Input id="p-un" value={user.username} readOnly className="bg-surface-2" /></Field>

            <div className="border-t border-line pt-5">
              <h2 className="font-bold">Ganti password</h2>
              <p className="text-sm text-muted">Kosongkan jika tidak ingin mengganti.</p>
            </div>
            <Field label="Password lama" htmlFor="p-old" error={errors.oldPw}><Input id="p-old" type="password" autoComplete="current-password" value={oldPw} onChange={(e) => setOldPw(e.target.value)} /></Field>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Password baru" htmlFor="p-new" error={errors.newPw} hint="Minimal 8 karakter."><Input id="p-new" type="password" autoComplete="new-password" value={newPw} onChange={(e) => setNewPw(e.target.value)} /></Field>
              <Field label="Konfirmasi password baru" htmlFor="p-conf" error={errors.confirm}><Input id="p-conf" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} /></Field>
            </div>
            <div><Button type="submit" variant="primary" disabled={busy}>{busy ? 'Menyimpan...' : 'Simpan perubahan'}</Button></div>
          </form>
        </Panel>

        <aside className="flex flex-col gap-6">
          <div>
            <p className="text-sm text-muted">Role</p>
            <Badge tone="accent" className="mt-1">{user.role === 'master' ? 'Admin / Master' : 'Kasir'}</Badge>
            <p className="mt-4 text-sm text-muted">Login terakhir</p>
            <p className="num text-sm font-semibold">{user.lastLoginAt ? tanggalJam(user.lastLoginAt) : '-'}</p>
          </div>
          <div>
            <p className="mb-2 text-sm font-semibold">Tampilan</p>
            <Segmented<ThemePref> label="Tema tampilan" value={theme} onChange={setTheme} className="w-full" size="sm"
              options={[{ value: 'light', label: <><Sun size={14} />Terang</> }, { value: 'dark', label: <><Moon size={14} />Gelap</> }, { value: 'system', label: <><Desktop size={14} />Sistem</> }]} />
          </div>
        </aside>
      </div>
    </>
  );
}

'use client';
import { useEffect, useState } from 'react';
import { PencilSimple, Plus, Trash } from '@phosphor-icons/react';
import { useSession, useUsers } from '@/lib/stores';
import type { Role, User } from '@/lib/types';
import { makeUser } from '@/lib/repo/auth';
import { hashPassword, newSalt } from '@/lib/crypto';
import { logActivity } from '@/lib/repo/logs';
import { tanggalJam } from '@/lib/format';
import { Button, IconButton } from '@/components/ui/Button';
import { Field, Input, Select } from '@/components/ui/Field';
import { Sheet, Dialog } from '@/components/ui/Overlay';
import { Avatar, Badge, ConfirmDialog, PageHeader, Panel } from '@/components/ui/misc';
import { DataTable } from '@/components/ui/DataTable';
import { toast } from '@/components/ui/Toast';

export default function UsersPage() {
  const users = useUsers((s) => s.items);
  const session = useSession((s) => s.session)!;
  const [editing, setEditing] = useState<User | 'new' | null>(null);
  const [deleting, setDeleting] = useState<User | null>(null);
  const [blocked, setBlocked] = useState('');
  const masters = users.filter((u) => u.role === 'master').length;

  function askDelete(u: User) {
    if (u.id === session.userId) { setBlocked('Tidak bisa menghapus akun sendiri.'); return; }
    if (u.role === 'master' && masters <= 1) { setBlocked('Harus ada minimal satu akun Admin / Master.'); return; }
    setDeleting(u);
  }

  return (
    <>
      <PageHeader title="Pengguna & Akun" subtitle="Akun login dan hak akses."
        actions={<Button variant="primary" icon={<Plus size={18} weight="bold" />} onClick={() => setEditing('new')}>Tambah pengguna</Button>} />
      <Panel className="overflow-hidden">
        <DataTable rows={users} rowKey={(u) => u.id} caption="Daftar pengguna"
          columns={[
            { key: 'name', header: 'Nama', primary: true, cell: (u) => <div className="flex items-center gap-3"><Avatar name={u.name} src={u.photo} size={36} /><span className="font-semibold">{u.name}{u.id === session.userId && <span className="ml-2 text-xs font-normal text-muted">(Anda)</span>}</span></div> },
            { key: 'username', header: 'Username', cell: (u) => <span className="num">{u.username}</span> },
            { key: 'role', header: 'Role', cell: (u) => <Badge tone={u.role === 'master' ? 'accent' : 'neutral'}>{u.role === 'master' ? 'Admin / Master' : 'Kasir'}</Badge> },
            { key: 'last', header: 'Login terakhir', cell: (u) => <span className="text-muted">{u.lastLoginAt ? tanggalJam(u.lastLoginAt) : 'Belum pernah'}</span> },
            { key: 'act', header: <span className="sr-only">Aksi</span>, align: 'right', cell: (u) => (
              <div className="flex justify-end gap-1">
                <IconButton label={`Edit ${u.name}`} onClick={() => setEditing(u)}><PencilSimple size={18} /></IconButton>
                <IconButton label={`Hapus ${u.name}`} className="hover:text-out" onClick={() => askDelete(u)}><Trash size={18} /></IconButton>
              </div>) },
          ]} />
      </Panel>

      <UserForm editing={editing} onClose={() => setEditing(null)} masters={masters} />
      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} title={`Hapus akun ${deleting?.name ?? ''}?`} message="Pengguna ini tidak bisa login lagi. Tindakan ini tidak bisa dibatalkan." confirmLabel="Hapus pengguna"
        onConfirm={() => { if (deleting) { useUsers.getState().remove(deleting.id); logActivity('SISTEM', 'Hapus pengguna', deleting.username); toast.success(`Akun ${deleting.name} dihapus.`); } setDeleting(null); }} />
      <Dialog open={!!blocked} onClose={() => setBlocked('')} title="Tidak bisa dihapus" size="sm" footer={<Button onClick={() => setBlocked('')}>Mengerti</Button>}>
        <p className="text-sm text-muted">{blocked}</p>
      </Dialog>
    </>
  );
}

function UserForm({ editing, onClose, masters }: { editing: User | 'new' | null; onClose: () => void; masters: number }) {
  const users = useUsers((s) => s.items);
  const isEdit = editing && editing !== 'new';
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Role>('kasir');
  const [errors, setErrors] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!editing) return;
    setErrors({}); setPassword('');
    if (editing === 'new') { setName(''); setUsername(''); setRole('kasir'); } else { setName(editing.name); setUsername(editing.username); setRole(editing.role); }
  }, [editing]);

  async function save() {
    const e: Record<string, string> = {};
    const un = username.trim().toLowerCase();
    if (!name.trim()) e.name = 'Nama wajib diisi.';
    if (!isEdit) {
      if (!/^[a-z0-9._]{3,32}$/.test(un)) e.username = 'Username 3-32 karakter: huruf kecil, angka, titik atau garis bawah.';
      else if (users.some((u) => u.username === un)) e.username = 'Username sudah dipakai.';
      if (password.length < 8) e.password = 'Password minimal 8 karakter.';
    } else if (password && password.length < 8) e.password = 'Password minimal 8 karakter.';
    if (isEdit && editing.role === 'master' && role !== 'master' && masters <= 1) e.role = 'Harus ada minimal satu akun Admin / Master.';
    setErrors(e);
    if (Object.keys(e).length) return;
    if (isEdit) {
      const patch: Partial<User> = { name: name.trim(), role };
      if (password) { const salt = newSalt(); patch.salt = salt; patch.passwordHash = await hashPassword(password, salt); }
      useUsers.getState().update(editing.id, patch);
      const s = useSession.getState().session;
      if (s?.userId === editing.id) useSession.getState().setSession({ ...s, name: name.trim(), role });
      logActivity('SISTEM', 'Ubah pengguna', `${editing.username}${password ? ' (password diganti)' : ''}`);
    } else {
      useUsers.getState().setAll([...users, await makeUser({ username: un, name, role, password })]);
      logActivity('SISTEM', 'Tambah pengguna', `${un} sebagai ${role === 'master' ? 'Admin / Master' : 'Kasir'}`);
    }
    toast.success(`Akun ${name.trim()} tersimpan.`);
    onClose();
  }

  return (
    <Sheet open={!!editing} onClose={onClose} title={isEdit ? 'Edit pengguna' : 'Tambah pengguna'}
      footer={<><Button onClick={onClose}>Batal</Button><Button variant="primary" onClick={save}>Simpan pengguna</Button></>}>
      <form className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); save(); }} noValidate>
        <Field label="Nama lengkap" htmlFor="u-name" required error={errors.name}><Input id="u-name" value={name} onChange={(e) => setName(e.target.value)} aria-invalid={!!errors.name} /></Field>
        <Field label="Username" htmlFor="u-un" required={!isEdit} error={errors.username} hint={isEdit ? 'Username tidak bisa diubah.' : undefined}>
          <Input id="u-un" value={username} readOnly={!!isEdit} className={isEdit ? 'bg-surface-2' : ''} autoCapitalize="none" onChange={(e) => setUsername(e.target.value)} aria-invalid={!!errors.username} />
        </Field>
        <Field label={isEdit ? 'Ganti password (opsional)' : 'Password'} htmlFor="u-pw" required={!isEdit} error={errors.password} hint="Minimal 8 karakter.">
          <Input id="u-pw" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={!!errors.password} />
        </Field>
        <Field label="Role / hak akses" htmlFor="u-role" error={errors.role}>
          <Select id="u-role" value={role} onChange={(e) => setRole(e.target.value as Role)}><option value="kasir">Kasir</option><option value="master">Admin / Master</option></Select>
        </Field>
        <button type="submit" className="sr-only">Simpan</button>
      </form>
    </Sheet>
  );
}

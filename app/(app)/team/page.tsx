'use client';
import { useEffect } from 'react';
import { useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Phone, PencilSimple, Plus, SignIn, SignOut, Trash, UsersThree, CheckCircle } from '@phosphor-icons/react';
import { useAttendance, useStaff } from '@/lib/stores';
import type { Staff } from '@/lib/types';
import { newId } from '@/lib/id';
import { dayKey } from '@/lib/format';
import { toggleAttendance } from '@/lib/repo/ops';
import { Button, IconButton } from '@/components/ui/Button';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import { Sheet } from '@/components/ui/Overlay';
import { Avatar, Badge, ConfirmDialog, EmptyState, ImagePicker, PageHeader, Panel } from '@/components/ui/misc';
import { toast } from '@/components/ui/Toast';

const schema = z.object({
  name: z.string().trim().min(1, 'Nama wajib diisi.'),
  nik: z.string().trim().regex(/^\d{16}$/, 'NIK harus 16 digit angka.'),
  phone: z.string().trim().regex(/^(08\d{8,11}|\+628\d{8,11})$/, 'Nomor telepon diawali 08 atau +62, total 10 sampai 13 digit.'),
  gender: z.enum(['Laki-laki', 'Perempuan']),
  position: z.enum(['Kasir', 'Dapur', 'Barista', 'Pelayan']),
  address: z.string().optional(),
  photo: z.string().optional(),
});
type FormValues = z.infer<typeof schema>;

export default function TeamPage() {
  const staff = useStaff((s) => s.items);
  const attendance = useAttendance((s) => s.items);
  const [editing, setEditing] = useState<Staff | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Staff | null>(null);
  const today = dayKey();
  const todayAtt = new Map(attendance.filter((a) => a.date === today).map((a) => [a.staffId, a]));
  const counts = { belum: 0, masuk: 0, pulang: 0 };
  staff.forEach((s) => { const a = todayAtt.get(s.id); if (!a) counts.belum++; else if (a.checkOut) counts.pulang++; else counts.masuk++; });

  return (
    <>
      <PageHeader title="Karyawan & Absensi" subtitle="Biodata karyawan dan absensi harian."
        actions={<Button variant="primary" icon={<Plus size={18} weight="bold" />} onClick={() => setEditing('new')}>Tambah karyawan</Button>} />

      {staff.length > 0 && (
        <div className="mb-5 flex flex-wrap gap-x-8 gap-y-2 text-sm">
          <span><span className="text-muted">Belum masuk </span><span className="num font-bold">{counts.belum}</span></span>
          <span><span className="text-muted">Sudah masuk </span><span className="num font-bold text-in">{counts.masuk}</span></span>
          <span><span className="text-muted">Sudah pulang </span><span className="num font-bold">{counts.pulang}</span></span>
        </div>
      )}

      <Panel>
        {staff.length === 0 ? (
          <EmptyState icon={<UsersThree size={40} />} title="Belum ada data karyawan." action={<Button variant="primary" onClick={() => setEditing('new')}>Tambah karyawan pertama</Button>} />
        ) : (
          <ul className="divide-y divide-line">
            {staff.map((s) => {
              const a = todayAtt.get(s.id);
              return (
                <li key={s.id} className="flex flex-wrap items-center gap-4 px-4 py-3.5 md:flex-nowrap">
                  <Avatar name={s.name} src={s.photo} size={48} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2"><p className="font-semibold">{s.name}</p><Badge tone="accent">{s.position}</Badge></div>
                    <p className="text-sm text-muted"><span className="num">NIK {s.nik}</span> · {s.gender}</p>
                    <a href={`tel:${s.phone}`} className="num inline-flex items-center gap-1 text-sm text-accent hover:underline"><Phone size={14} />{s.phone}</a>
                  </div>
                  <div className="text-sm md:w-40">
                    {!a ? <span className="text-muted">Belum masuk</span>
                      : a.checkOut ? <span>Pulang <span className="num font-semibold">{a.checkOut}</span><span className="block text-xs text-muted">Masuk {a.checkIn}</span></span>
                        : <span className="text-in font-semibold">Masuk <span className="num">{a.checkIn}</span></span>}
                  </div>
                  <div className="flex items-center gap-1">
                    {!a ? <Button size="sm" variant="primary" icon={<SignIn size={16} />} onClick={() => { toggleAttendance(s.id); toast.success(`${s.name} absen masuk.`); }}>Absen masuk</Button>
                      : !a.checkOut ? <Button size="sm" icon={<SignOut size={16} />} onClick={() => { toggleAttendance(s.id); toast.success(`${s.name} absen pulang.`); }}>Absen pulang</Button>
                        : <Button size="sm" disabled icon={<CheckCircle size={16} />}>Selesai hari ini</Button>}
                    <IconButton label={`Edit ${s.name}`} onClick={() => setEditing(s)}><PencilSimple size={18} /></IconButton>
                    <IconButton label={`Hapus ${s.name}`} className="hover:text-out" onClick={() => setDeleting(s)}><Trash size={18} /></IconButton>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

      <StaffForm editing={editing} onClose={() => setEditing(null)} />
      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} title={`Hapus data ${deleting?.name ?? ''}?`} message="Biodata dan riwayat absensi karyawan ini akan dihapus. Tindakan ini tidak bisa dibatalkan." confirmLabel="Hapus karyawan"
        onConfirm={() => {
          if (!deleting) return;
          useStaff.getState().remove(deleting.id);
          useAttendance.getState().setAll(useAttendance.getState().items.filter((a) => a.staffId !== deleting.id));
          toast.success(`Data ${deleting.name} dihapus.`);
          setDeleting(null);
        }} />
    </>
  );
}

function StaffForm({ editing, onClose }: { editing: Staff | 'new' | null; onClose: () => void }) {
  const { register, handleSubmit, control, reset, formState: { errors } } = useForm<FormValues>({ resolver: zodResolver(schema) });
  useEffect(() => {
    if (!editing) return;
    reset(editing === 'new' ? { name: '', nik: '', phone: '', gender: 'Perempuan', position: 'Pelayan', address: '', photo: undefined } : { ...editing, address: editing.address ?? '' });
  }, [editing, reset]);
  const onSubmit = (v: FormValues) => {
    const data = { ...v, address: v.address?.trim() || undefined };
    if (editing && editing !== 'new') useStaff.getState().update(editing.id, data);
    else useStaff.getState().add({ id: newId('stf'), ...data });
    toast.success(`Biodata ${v.name} tersimpan.`);
    onClose();
  };
  return (
    <Sheet open={!!editing} onClose={onClose} title={editing === 'new' ? 'Tambah karyawan' : 'Edit biodata karyawan'}
      footer={<><Button onClick={onClose}>Batal</Button><Button variant="primary" onClick={handleSubmit(onSubmit)}>Simpan biodata</Button></>}>
      <form className="flex flex-col gap-5" onSubmit={handleSubmit(onSubmit)} noValidate>
        <Field label="Foto (opsional)"><Controller control={control} name="photo" render={({ field }) => <ImagePicker value={field.value} onChange={field.onChange} fallback={<UsersThree size={24} />} />} /></Field>
        <Field label="Nama lengkap" htmlFor="st-name" required error={errors.name?.message}><Input id="st-name" placeholder="Contoh: Siti Rahmawati" aria-invalid={!!errors.name} {...register('name')} /></Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="NIK" htmlFor="st-nik" required error={errors.nik?.message}><Input id="st-nik" inputMode="numeric" maxLength={16} placeholder="3201xxxxxxxxxxxx" aria-invalid={!!errors.nik} {...register('nik')} /></Field>
          <Field label="No. telepon" htmlFor="st-phone" required error={errors.phone?.message}><Input id="st-phone" inputMode="tel" placeholder="0812xxxxxxxx" aria-invalid={!!errors.phone} {...register('phone')} /></Field>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Jenis kelamin" htmlFor="st-g"><Select id="st-g" {...register('gender')}><option>Perempuan</option><option>Laki-laki</option></Select></Field>
          <Field label="Bagian / posisi" htmlFor="st-p"><Select id="st-p" {...register('position')}><option>Kasir</option><option>Dapur</option><option>Barista</option><option>Pelayan</option></Select></Field>
        </div>
        <Field label="Alamat rumah" htmlFor="st-a"><Textarea id="st-a" placeholder="Alamat lengkap tempat tinggal" {...register('address')} /></Field>
        <button type="submit" className="sr-only">Simpan</button>
      </form>
    </Sheet>
  );
}

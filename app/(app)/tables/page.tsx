'use client';
import { useEffect, useState } from 'react';
import { Armchair, CalendarPlus, PencilSimple, Plus, Trash, Users } from '@phosphor-icons/react';
import { useTables } from '@/lib/stores';
import type { Table, TableStatus } from '@/lib/types';
import { newId } from '@/lib/id';
import { Button, IconButton } from '@/components/ui/Button';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import { Dialog, Sheet } from '@/components/ui/Overlay';
import { ConfirmDialog, EmptyState, PageHeader, Panel } from '@/components/ui/misc';
import { toast } from '@/components/ui/Toast';
import { logActivity } from '@/lib/repo/logs';
import { cn } from '@/components/ui/cn';

const STATUS: Record<TableStatus, { label: string; tile: string; dot: string }> = {
  KOSONG: { label: 'Kosong', tile: 'border-line bg-surface hover:border-accent', dot: 'bg-in' },
  TERISI: { label: 'Terisi', tile: 'border-accent bg-accent-soft', dot: 'bg-accent' },
  RESERVASI: { label: 'Reservasi', tile: 'border-warn bg-warn-soft', dot: 'bg-warn' },
};

export default function TablesPage() {
  const tables = useTables((s) => s.items);
  const [editing, setEditing] = useState<Table | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Table | null>(null);
  const [booking, setBooking] = useState(false);
  const [askRes, setAskRes] = useState<Table | null>(null);
  const sorted = [...tables].sort((a, b) => a.name.localeCompare(b.name, 'id', { numeric: true }));
  const count = (s: TableStatus) => tables.filter((t) => t.status === s).length;

  function click(t: Table) {
    if (t.status === 'RESERVASI') { setAskRes(t); return; }
    useTables.getState().update(t.id, { status: t.status === 'KOSONG' ? 'TERISI' : 'KOSONG' });
  }

  return (
    <>
      <PageHeader title="Meja & Reservasi" subtitle="Klik meja untuk mengganti status."
        actions={<>
          <Button icon={<CalendarPlus size={18} />} onClick={() => setBooking(true)} disabled={!tables.some((t) => t.status === 'KOSONG')}>Catat reservasi</Button>
          <Button variant="primary" icon={<Plus size={18} weight="bold" />} onClick={() => setEditing('new')}>Tambah meja</Button>
        </>} />

      <div className="mb-5 flex flex-wrap gap-5 text-sm" aria-label="Keterangan status">
        {(Object.keys(STATUS) as TableStatus[]).map((s) => (
          <span key={s} className="inline-flex items-center gap-2"><span className={cn('h-2.5 w-2.5 rounded-full', STATUS[s].dot)} />{STATUS[s].label} <span className="num font-bold">{count(s)}</span></span>
        ))}
      </div>

      {tables.length === 0 ? (
        <Panel><EmptyState icon={<Armchair size={40} />} title="Belum ada meja." body="Tambahkan meja supaya bisa dipilih saat pesanan dine-in." action={<Button variant="primary" onClick={() => setEditing('new')}>Tambah meja</Button>} /></Panel>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {sorted.map((t) => (
            <li key={t.id} className={cn('group relative flex min-h-36 flex-col rounded-[var(--radius-panel)] border-2 transition-colors', STATUS[t.status].tile)}>
              <button type="button" onClick={() => click(t)} className="flex flex-1 flex-col items-start p-4 text-left cursor-pointer" aria-label={`${t.name}, ${STATUS[t.status].label}. Klik untuk ubah status`}>
                <span className="text-lg font-bold">{t.name}</span>
                <span className="mt-0.5 inline-flex items-center gap-1 text-sm text-muted"><Users size={14} />{t.capacity} orang</span>
                <span className="mt-auto pt-3 text-sm font-semibold">{STATUS[t.status].label}</span>
                {t.reservation && <span className="text-xs text-warn-ink">{t.reservation.guestName} · {t.reservation.time}{t.reservation.note ? ` · ${t.reservation.note}` : ''}</span>}
              </button>
              <div className="absolute right-2 top-2 flex gap-0.5">
                <IconButton label={`Edit ${t.name}`} className="!h-8 !w-8" onClick={() => setEditing(t)}><PencilSimple size={16} /></IconButton>
                <IconButton label={`Hapus ${t.name}`} className="!h-8 !w-8 hover:text-out" onClick={() => setDeleting(t)}><Trash size={16} /></IconButton>
              </div>
            </li>
          ))}
        </ul>
      )}

      <TableForm editing={editing} onClose={() => setEditing(null)} nextNumber={tables.length + 1} />
      <BookingForm open={booking} onClose={() => setBooking(false)} tables={sorted.filter((t) => t.status === 'KOSONG')} />

      <Dialog open={!!askRes} onClose={() => setAskRes(null)} title={`Reservasi ${askRes?.name ?? ''}`} size="sm"
        footer={<>
          <Button onClick={() => { if (askRes) useTables.getState().update(askRes.id, { status: 'KOSONG', reservation: undefined }); toast.info('Reservasi dibatalkan.'); setAskRes(null); }}>Batalkan reservasi</Button>
          <Button variant="primary" onClick={() => { if (askRes) useTables.getState().update(askRes.id, { status: 'TERISI', reservation: undefined }); setAskRes(null); }}>Tamu sudah datang</Button>
        </>}>
        {askRes?.reservation && <p className="text-sm text-muted">Atas nama <span className="font-semibold text-ink">{askRes.reservation.guestName}</span>, jam {askRes.reservation.time}. Tamu sudah datang?</p>}
      </Dialog>

      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} title={`Hapus ${deleting?.name ?? ''} dari denah?`} message="Tindakan ini tidak bisa dibatalkan." confirmLabel="Hapus meja"
        onConfirm={() => { if (deleting) { useTables.getState().remove(deleting.id); logActivity('SISTEM', 'Hapus meja', deleting.name); toast.success(`${deleting.name} dihapus.`); } setDeleting(null); }} />
    </>
  );
}

function TableForm({ editing, onClose, nextNumber }: { editing: Table | 'new' | null; onClose: () => void; nextNumber: number }) {
  const [name, setName] = useState('');
  const [cap, setCap] = useState('4');
  const [err, setErr] = useState('');
  useEffect(() => {
    if (!editing) return;
    setErr('');
    if (editing === 'new') { setName(`Meja ${nextNumber}`); setCap('4'); } else { setName(editing.name); setCap(String(editing.capacity)); }
  }, [editing, nextNumber]);
  function save() {
    const c = parseInt(cap, 10);
    if (!name.trim()) { setErr('Nama meja wajib diisi.'); return; }
    if (!(c >= 1)) { setErr('Kapasitas minimal 1 orang.'); return; }
    if (editing && editing !== 'new') useTables.getState().update(editing.id, { name: name.trim(), capacity: c });
    else useTables.getState().add({ id: newId('tbl'), name: name.trim(), capacity: c, status: 'KOSONG' });
    logActivity('SISTEM', editing && editing !== 'new' ? 'Ubah meja' : 'Tambah meja', `${name.trim()} (${c} orang)`);
    toast.success(`${name.trim()} tersimpan.`);
    onClose();
  }
  return (
    <Sheet open={!!editing} onClose={onClose} title={editing === 'new' ? 'Tambah meja' : 'Edit meja'}
      footer={<><Button onClick={onClose}>Batal</Button><Button variant="primary" onClick={save}>Simpan meja</Button></>}>
      <form className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Field label="Nama / nomor meja" htmlFor="t-name" required><Input id="t-name" placeholder="Contoh: Meja 7 atau VIP 2" value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Kapasitas (orang)" htmlFor="t-cap" required><Input id="t-cap" inputMode="numeric" value={cap} onChange={(e) => setCap(e.target.value.replace(/\D/g, ''))} /></Field>
        {err && <p className="text-sm text-out" role="alert">{err}</p>}
        <button type="submit" className="sr-only">Simpan</button>
      </form>
    </Sheet>
  );
}

function BookingForm({ open, onClose, tables }: { open: boolean; onClose: () => void; tables: Table[] }) {
  const [tid, setTid] = useState('');
  const [guest, setGuest] = useState('');
  const [time, setTime] = useState('19:00');
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => { if (open) { setTid(tables[0]?.id ?? ''); setGuest(''); setTime('19:00'); setNote(''); setErr(''); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  function save() {
    if (!tid) { setErr('Pilih meja.'); return; }
    if (!guest.trim()) { setErr('Nama tamu wajib diisi.'); return; }
    if (!time) { setErr('Jam datang wajib diisi.'); return; }
    useTables.getState().update(tid, { status: 'RESERVASI', reservation: { guestName: guest.trim(), time, note: note.trim() || undefined } });
    logActivity('SISTEM', 'Catat reservasi', `${guest.trim()} jam ${time}`);
    toast.success(`Reservasi atas nama ${guest.trim()} tercatat.`);
    onClose();
  }
  return (
    <Sheet open={open} onClose={onClose} title="Catat reservasi" footer={<><Button onClick={onClose}>Batal</Button><Button variant="primary" onClick={save}>Simpan reservasi</Button></>}>
      <form className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Field label="Pilih meja" htmlFor="b-table" required>
          <Select id="b-table" value={tid} onChange={(e) => setTid(e.target.value)}>
            {tables.map((t) => <option key={t.id} value={t.id}>{t.name} (kapasitas {t.capacity} orang)</option>)}
          </Select>
        </Field>
        <Field label="Nama tamu" htmlFor="b-guest" required><Input id="b-guest" placeholder="Contoh: Bpk. Rahmat" value={guest} onChange={(e) => setGuest(e.target.value)} /></Field>
        <Field label="Jam datang" htmlFor="b-time" required><Input id="b-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} /></Field>
        <Field label="Keterangan" htmlFor="b-note"><Textarea id="b-note" placeholder="Contoh: ulang tahun, minta dekat jendela" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        {err && <p className="text-sm text-out" role="alert">{err}</p>}
        <button type="submit" className="sr-only">Simpan</button>
      </form>
    </Sheet>
  );
}

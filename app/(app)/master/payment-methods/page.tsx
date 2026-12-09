'use client';
import { useEffect, useState } from 'react';
import { PencilSimple, Plus, Trash } from '@phosphor-icons/react';
import { usePaymentMethods, useSales } from '@/lib/stores';
import type { IconName, PaymentMethod } from '@/lib/types';
import { newId } from '@/lib/id';
import { num } from '@/lib/format';
import { Button, IconButton } from '@/components/ui/Button';
import { Field, Input, Switch } from '@/components/ui/Field';
import { Dialog, Sheet } from '@/components/ui/Overlay';
import { ConfirmDialog, PageHeader, Panel } from '@/components/ui/misc';
import { AppIcon, IconPicker, PAY_ICONS } from '@/components/ui/icons';
import { toast } from '@/components/ui/Toast';
import { logActivity } from '@/lib/repo/logs';

export default function PaymentMethodsPage() {
  const methods = usePaymentMethods((s) => s.items);
  const sales = useSales((s) => s.items);
  const [editing, setEditing] = useState<PaymentMethod | 'new' | null>(null);
  const [deleting, setDeleting] = useState<PaymentMethod | null>(null);
  const [blocked, setBlocked] = useState('');
  const activeCount = methods.filter((m) => m.active).length;
  const usedIn = (m: PaymentMethod) => sales.some((s) => s.paymentMethodId === m.id || s.paymentMethodName === m.name);

  function toggle(m: PaymentMethod, v: boolean) {
    if (!v && activeCount <= 1) { setBlocked('Minimal satu metode pembayaran harus aktif.'); return; }
    usePaymentMethods.getState().update(m.id, { active: v });
    logActivity('SISTEM', v ? 'Aktifkan metode pembayaran' : 'Nonaktifkan metode pembayaran', m.name);
    toast.success(`${m.name} ${v ? 'aktif di kasir' : 'dinonaktifkan'}.`);
  }
  function askDelete(m: PaymentMethod) {
    if (usedIn(m)) { setBlocked(`${m.name} sudah dipakai di transaksi, jadi tidak bisa dihapus. Nonaktifkan saja.`); return; }
    if (m.active && activeCount <= 1) { setBlocked('Minimal satu metode pembayaran harus aktif.'); return; }
    setDeleting(m);
  }

  return (
    <>
      <PageHeader title="Metode Pembayaran" subtitle="Hanya metode yang aktif yang muncul di kasir."
        actions={<Button variant="primary" icon={<Plus size={18} weight="bold" />} onClick={() => setEditing('new')}>Tambah metode</Button>} />
      <Panel>
        <ul className="divide-y divide-line">
          {methods.map((m) => (
            <li key={m.id} className="flex items-center gap-3 px-4 py-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-[var(--radius-ctl)] bg-surface-2"><AppIcon name={m.icon} size={20} /></span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{m.name}</p>
                <p className="text-sm text-muted">Biaya <span className="num">{num(m.feePercent)}%</span> · {m.active ? 'Aktif di kasir' : 'Nonaktif'}</p>
              </div>
              <Switch checked={m.active} onChange={(v) => toggle(m, v)} label={`${m.name} aktif di kasir`} />
              <IconButton label={`Edit ${m.name}`} onClick={() => setEditing(m)}><PencilSimple size={18} /></IconButton>
              <IconButton label={`Hapus ${m.name}`} className="hover:text-out" onClick={() => askDelete(m)}><Trash size={18} /></IconButton>
            </li>
          ))}
        </ul>
      </Panel>

      <MethodForm editing={editing} onClose={() => setEditing(null)} />
      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} title={`Hapus ${deleting?.name ?? ''}?`} message="Tindakan ini tidak bisa dibatalkan." confirmLabel="Hapus metode"
        onConfirm={() => { if (deleting) { usePaymentMethods.getState().remove(deleting.id); logActivity('SISTEM', 'Hapus metode pembayaran', deleting.name); toast.success(`${deleting.name} dihapus.`); } setDeleting(null); }} />
      <Dialog open={!!blocked} onClose={() => setBlocked('')} title="Tidak bisa diubah" size="sm" footer={<Button onClick={() => setBlocked('')}>Mengerti</Button>}>
        <p className="text-sm text-muted">{blocked}</p>
      </Dialog>
    </>
  );
}

function MethodForm({ editing, onClose }: { editing: PaymentMethod | 'new' | null; onClose: () => void }) {
  const [name, setName] = useState('');
  const [icon, setIcon] = useState<IconName>('Wallet');
  const [fee, setFee] = useState('0');
  const [err, setErr] = useState('');
  useEffect(() => {
    if (!editing) return;
    setErr('');
    if (editing === 'new') { setName(''); setIcon('Wallet'); setFee('0'); } else { setName(editing.name); setIcon(editing.icon); setFee(String(editing.feePercent)); }
  }, [editing]);
  function save() {
    const f = parseFloat(fee.replace(',', '.'));
    if (!name.trim()) { setErr('Nama metode wajib diisi.'); return; }
    const selfId = editing && editing !== 'new' ? editing.id : null;
    if (usePaymentMethods.getState().items.some((m) => m.id !== selfId && m.name.trim().toLowerCase() === name.trim().toLowerCase())) { setErr('Nama metode sudah dipakai.'); return; }
    if (!(f >= 0 && f <= 10)) { setErr('Biaya harus antara 0 dan 10%.'); return; }
    if (editing && editing !== 'new') usePaymentMethods.getState().update(editing.id, { name: name.trim(), icon, feePercent: f });
    else usePaymentMethods.getState().setAll([...usePaymentMethods.getState().items, { id: newId('pm'), name: name.trim(), icon, feePercent: f, active: true }]);
    logActivity('SISTEM', editing && editing !== 'new' ? 'Ubah metode pembayaran' : 'Tambah metode pembayaran', name.trim());
    toast.success(`Metode ${name.trim()} tersimpan.`);
    onClose();
  }
  return (
    <Sheet open={!!editing} onClose={onClose} title={editing === 'new' ? 'Tambah metode pembayaran' : 'Edit metode pembayaran'}
      footer={<><Button onClick={onClose}>Batal</Button><Button variant="primary" onClick={save}>Simpan metode</Button></>}>
      <form className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Field label="Nama metode" htmlFor="pm-name" required><Input id="pm-name" placeholder="Contoh: BCA Virtual Account" value={name} onChange={(e) => { setName(e.target.value); setErr(''); }} /></Field>
        <Field label="Ikon"><IconPicker value={icon} onChange={setIcon} options={PAY_ICONS} /></Field>
        <Field label="Biaya (%)" htmlFor="pm-fee" hint="Dicatat sebagai informasi, tidak ditambahkan ke tagihan."><Input id="pm-fee" inputMode="decimal" value={fee} onChange={(e) => { setFee(e.target.value); setErr(''); }} /></Field>
        {err && <p className="text-sm text-out" role="alert">{err}</p>}
        <button type="submit" className="sr-only">Simpan</button>
      </form>
    </Sheet>
  );
}

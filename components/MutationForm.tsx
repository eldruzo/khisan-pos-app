'use client';
import { useEffect, useState } from 'react';
import { useStocks } from '@/lib/stores';
import { recordMutation } from '@/lib/repo/ops';
import { num } from '@/lib/format';
import { Button } from './ui/Button';
import { Field, Input, Segmented, Select, Textarea } from './ui/Field';
import { Sheet } from './ui/Overlay';
import { toast } from './ui/Toast';

export function MutationForm({ open, onClose, stockId }: { open: boolean; onClose: () => void; stockId?: string }) {
  const stocks = useStocks((s) => s.items);
  const [sid, setSid] = useState('');
  const [type, setType] = useState<'MASUK' | 'KELUAR'>('MASUK');
  const [qty, setQty] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => { if (open) { setSid(stockId ?? ''); setType('MASUK'); setQty(''); setNote(''); setError(''); } }, [open, stockId]);
  const stock = stocks.find((s) => s.id === sid);

  function save() {
    const n = parseFloat(qty.replace(',', '.'));
    if (!stock) { setError('Pilih bahan baku.'); return; }
    if (!(n > 0)) { setError('Jumlah harus lebih dari 0.'); return; }
    const res = recordMutation({ stockId: stock.id, type, qty: n, note: note.trim() });
    if (!res.ok) { setError(res.error); return; }
    toast.success(`Mutasi ${type === 'MASUK' ? 'stok masuk' : 'stok keluar'} untuk ${stock.name} tercatat.`);
    onClose();
  }

  return (
    <Sheet open={open} onClose={onClose} title="Catat mutasi" description="Catat belanja (stok masuk) atau pemakaian, bahan basi dan rusak (stok keluar)."
      footer={<><Button onClick={onClose}>Batal</Button><Button variant="primary" onClick={save}>Catat mutasi</Button></>}>
      <form className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Field label="Bahan baku" htmlFor="mu-stock" required error={error === 'Pilih bahan baku.' ? error : undefined}>
          <Select id="mu-stock" value={sid} onChange={(e) => setSid(e.target.value)}>
            <option value="">Pilih bahan baku</option>
            {stocks.map((s) => <option key={s.id} value={s.id}>{s.name} (sisa {num(s.qty)} {s.unit})</option>)}
          </Select>
        </Field>
        <Field label="Jenis mutasi">
          <Segmented label="Jenis mutasi" value={type} onChange={setType} className="w-full"
            options={[{ value: 'MASUK', label: 'Stok masuk (restock)' }, { value: 'KELUAR', label: 'Stok keluar' }]} />
        </Field>
        <Field label={`Jumlah${stock ? ` (${stock.unit})` : ''}`} htmlFor="mu-qty" required error={error && error !== 'Pilih bahan baku.' ? error : undefined} hint={stock && type === 'KELUAR' ? `Maksimal ${num(stock.qty)} ${stock.unit}` : undefined}>
          <Input id="mu-qty" inputMode="decimal" placeholder="10" value={qty} onChange={(e) => { setQty(e.target.value); setError(''); }} aria-invalid={!!error && error !== 'Pilih bahan baku.'} />
        </Field>
        <Field label="Keterangan" htmlFor="mu-note">
          <Textarea id="mu-note" placeholder="Contoh: belanja di Toko Sembako Jaya / bahan basi" value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <button type="submit" className="sr-only">Simpan</button>
      </form>
    </Sheet>
  );
}

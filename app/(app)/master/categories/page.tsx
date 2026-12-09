'use client';
import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, PencilSimple, Plus, Trash } from '@phosphor-icons/react';
import { useCategories, useMenus } from '@/lib/stores';
import type { Category, IconName } from '@/lib/types';
import { newId } from '@/lib/id';
import { Button, IconButton } from '@/components/ui/Button';
import { Field, Input, Switch } from '@/components/ui/Field';
import { Dialog, Sheet } from '@/components/ui/Overlay';
import { Badge, ConfirmDialog, EmptyState, PageHeader, Panel } from '@/components/ui/misc';
import { AppIcon, FOOD_ICONS, IconPicker } from '@/components/ui/icons';
import { toast } from '@/components/ui/Toast';
import { logActivity } from '@/lib/repo/logs';

export default function CategoriesPage() {
  const categories = useCategories((s) => s.items);
  const menus = useMenus((s) => s.items);
  const sorted = [...categories].sort((a, b) => a.order - b.order);
  const [editing, setEditing] = useState<Category | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Category | null>(null);
  const used = (id: string) => menus.filter((m) => m.categoryId === id).length;

  function move(idx: number, dir: -1 | 1) {
    const arr = [...sorted];
    const j = idx + dir;
    if (j < 0 || j >= arr.length) return;
    [arr[idx], arr[j]] = [arr[j]!, arr[idx]!];
    useCategories.getState().setAll(arr.map((c, i) => ({ ...c, order: i })));
  }

  return (
    <>
      <PageHeader title="Kategori Produk" subtitle="Urutan di sini menjadi urutan tab di kasir. Kategori nonaktif tidak tampil di kasir."
        actions={<Button variant="primary" icon={<Plus size={18} weight="bold" />} onClick={() => setEditing('new')}>Tambah kategori</Button>} />
      <Panel>
        {sorted.length === 0 ? <EmptyState title="Belum ada kategori." action={<Button variant="primary" onClick={() => setEditing('new')}>Tambah kategori</Button>} /> : (
          <ul className="divide-y divide-line">
            {sorted.map((c, i) => (
              <li key={c.id} className="flex items-center gap-3 px-4 py-3">
                <div className="flex flex-col">
                  <IconButton label={`Naikkan ${c.name}`} className="!h-7 !w-7" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={14} /></IconButton>
                  <IconButton label={`Turunkan ${c.name}`} className="!h-7 !w-7" disabled={i === sorted.length - 1} onClick={() => move(i, 1)}><ArrowDown size={14} /></IconButton>
                </div>
                <span className="flex h-10 w-10 items-center justify-center rounded-[var(--radius-ctl)] bg-surface-2 text-ink"><AppIcon name={c.icon} size={20} /></span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{c.name}</p>
                  <p className="text-sm text-muted">{used(c.id)} menu</p>
                </div>
                {!c.active && <Badge>Nonaktif</Badge>}
                <Switch checked={c.active} label={`${c.name} aktif`} onChange={(v) => { useCategories.getState().update(c.id, { active: v }); toast.success(`${c.name} ${v ? 'diaktifkan' : 'dinonaktifkan'}.`); }} />
                <IconButton label={`Edit ${c.name}`} onClick={() => setEditing(c)}><PencilSimple size={18} /></IconButton>
                <IconButton label={`Hapus ${c.name}`} className="hover:text-out" onClick={() => setDeleting(c)}><Trash size={18} /></IconButton>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <CategoryForm editing={editing} onClose={() => setEditing(null)} count={categories.length} />
      {deleting && used(deleting.id) > 0 ? (
        <Dialog open onClose={() => setDeleting(null)} title={`${deleting.name} masih dipakai`} size="sm"
          footer={<><Button onClick={() => setDeleting(null)}>Tutup</Button><Button variant="primary" onClick={() => { useCategories.getState().update(deleting.id, { active: false }); toast.success(`${deleting.name} dinonaktifkan.`); setDeleting(null); }}>Nonaktifkan saja</Button></>}>
          <p className="text-sm text-muted">Kategori ini dipakai {used(deleting.id)} menu. Pindahkan menunya ke kategori lain, atau nonaktifkan kategori ini.</p>
        </Dialog>
      ) : (
        <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} title={`Hapus kategori ${deleting?.name ?? ''}?`} message="Tindakan ini tidak bisa dibatalkan." confirmLabel="Hapus kategori"
          onConfirm={() => { if (deleting) { useCategories.getState().remove(deleting.id); logActivity('MENU', 'Hapus kategori', deleting.name); toast.success(`Kategori ${deleting.name} dihapus.`); } setDeleting(null); }} />
      )}
    </>
  );
}

function CategoryForm({ editing, onClose, count }: { editing: Category | 'new' | null; onClose: () => void; count: number }) {
  const [name, setName] = useState('');
  const [icon, setIcon] = useState<IconName>('ForkKnife');
  const [err, setErr] = useState('');
  useEffect(() => {
    if (!editing) return;
    setErr('');
    if (editing === 'new') { setName(''); setIcon('ForkKnife'); } else { setName(editing.name); setIcon(editing.icon); }
  }, [editing]);
  function save() {
    if (!name.trim()) { setErr('Nama kategori wajib diisi.'); return; }
    const selfId = editing && editing !== 'new' ? editing.id : null;
    if (useCategories.getState().items.some((c) => c.id !== selfId && c.name.trim().toLowerCase() === name.trim().toLowerCase())) { setErr('Nama kategori sudah dipakai.'); return; }
    if (editing && editing !== 'new') useCategories.getState().update(editing.id, { name: name.trim(), icon });
    else useCategories.getState().setAll([...useCategories.getState().items, { id: newId('cat'), name: name.trim(), icon, active: true, order: count }]);
    logActivity('MENU', editing && editing !== 'new' ? 'Ubah kategori' : 'Tambah kategori', name.trim());
    toast.success(`Kategori ${name.trim()} tersimpan.`);
    onClose();
  }
  return (
    <Sheet open={!!editing} onClose={onClose} title={editing === 'new' ? 'Tambah kategori' : 'Edit kategori'}
      footer={<><Button onClick={onClose}>Batal</Button><Button variant="primary" onClick={save}>Simpan kategori</Button></>}>
      <form className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Field label="Nama kategori" htmlFor="c-name" required error={err}><Input id="c-name" placeholder="Contoh: Makanan Berat" value={name} onChange={(e) => { setName(e.target.value); setErr(''); }} /></Field>
        <Field label="Ikon"><IconPicker value={icon} onChange={setIcon} options={FOOD_ICONS} /></Field>
        <button type="submit" className="sr-only">Simpan</button>
      </form>
    </Sheet>
  );
}

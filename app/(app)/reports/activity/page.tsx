'use client';
import { useMemo, useState } from 'react';
import { BookOpen, DownloadSimple, Gear, ListChecks, Package, ShoppingCart, SignIn, SignOut } from '@phosphor-icons/react';
import { useLogs } from '@/lib/stores';
import type { LogCategory } from '@/lib/types';
import { inRange } from '@/lib/domain/period';
import { downloadCsv } from '@/lib/domain/export';
import { dayKey, jam, tanggal, tanggalJam } from '@/lib/format';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Field';
import { Badge, EmptyState, Panel } from '@/components/ui/misc';
import { DataTable } from '@/components/ui/DataTable';
import { FilterBar, FilterItem, SearchInput } from '@/components/ui/Filters';
import { RangeFilter } from '@/components/RangeFilter';
import { toast } from '@/components/ui/Toast';

const CAT: Record<LogCategory, { label: string; icon: React.ReactNode; tone: 'accent' | 'in' | 'out' | 'warn' | 'neutral' }> = {
  LOGIN: { label: 'Login', icon: <SignIn size={14} />, tone: 'accent' },
  LOGOUT: { label: 'Logout', icon: <SignOut size={14} />, tone: 'neutral' },
  TRANSAKSI: { label: 'Transaksi', icon: <ShoppingCart size={14} />, tone: 'in' },
  STOK: { label: 'Stok', icon: <Package size={14} />, tone: 'warn' },
  MENU: { label: 'Menu & resep', icon: <BookOpen size={14} />, tone: 'accent' },
  SISTEM: { label: 'Sistem', icon: <Gear size={14} />, tone: 'neutral' },
};

export default function ActivityReportPage() {
  const logs = useLogs((s) => s.items);
  const [[from, to], setRange] = useState<[string, string]>(['', '']);
  const [user, setUser] = useState('');
  const [cat, setCat] = useState<'' | LogCategory>('');
  const [q, setQ] = useState('');
  const users = useMemo(() => [...new Set(logs.map((l) => l.userName))].sort(), [logs]);
  const qq = q.trim().toLowerCase();
  const rows = logs.filter((l) => inRange(l.timestamp, from, to) && (!user || l.userName === user) && (!cat || l.category === cat)
    && (!qq || l.activity.toLowerCase().includes(qq) || l.details.toLowerCase().includes(qq) || l.userName.toLowerCase().includes(qq)));
  const active = !!from || !!to || !!user || !!cat || !!q;

  function exportCsv() {
    if (rows.length === 0) { toast.error('Tidak ada log untuk diekspor.'); return; }
    downloadCsv(['Waktu', 'Jam', 'Nama pengguna', 'Role', 'Kategori', 'Aktivitas', 'Rincian', 'Perangkat'],
      rows.map((l) => [tanggal(l.timestamp, 'yyyy-MM-dd'), jam(l.timestamp), l.userName, l.role === 'master' ? 'Admin / Master' : 'Kasir', CAT[l.category].label, l.activity, l.details, l.device]),
      `laporan-aktivitas-khisan-${dayKey()}.csv`);
  }

  return (
    <>
      <FilterBar active={active} onReset={() => { setRange(['', '']); setUser(''); setCat(''); setQ(''); }}>
        <RangeFilter from={from} to={to} onChange={(f, t) => setRange([f, t])} quick={false} />
        <FilterItem label="Pengguna" htmlFor="ac-user"><Select id="ac-user" value={user} onChange={(e) => setUser(e.target.value)}><option value="">Semua pengguna</option>{users.map((u) => <option key={u}>{u}</option>)}</Select></FilterItem>
        <FilterItem label="Jenis aktivitas" htmlFor="ac-cat"><Select id="ac-cat" value={cat} onChange={(e) => setCat(e.target.value as typeof cat)}>
          <option value="">Semua aktivitas</option><option value="LOGIN">Login</option><option value="TRANSAKSI">Transaksi kasir</option><option value="STOK">Perubahan stok</option>
          <option value="MENU">Menu & resep</option><option value="SISTEM">Sistem</option><option value="LOGOUT">Logout</option></Select></FilterItem>
        <FilterItem label="Cari" htmlFor="ac-q" className="flex-1 min-w-[14rem]"><SearchInput id="ac-q" value={q} onChange={setQ} placeholder="Cari aktivitas, nama, rincian" /></FilterItem>
      </FilterBar>

      <Panel className="overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
          <div><h2 className="font-bold">Jejak aktivitas pengguna</h2><p className="text-sm text-muted">Total log: <span className="num font-semibold">{rows.length}</span></p></div>
          <Button size="sm" icon={<DownloadSimple size={16} />} onClick={exportCsv} className="no-print">Ekspor CSV</Button>
        </div>
        <DataTable rows={rows} rowKey={(l) => l.id} caption="Log aktivitas"
          empty={<EmptyState icon={<ListChecks size={40} />} title="Tidak ada log aktivitas." body="Coba ubah tanggal atau filter pengguna." />}
          columns={[
            { key: 'time', header: 'Waktu', cell: (l) => <span className="num whitespace-nowrap">{tanggalJam(l.timestamp)}</span> },
            { key: 'user', header: 'Pengguna', primary: true, cell: (l) => <span className="font-semibold">{l.userName}<span className="block text-xs font-normal text-muted">{l.role === 'master' ? 'Admin / Master' : 'Kasir'}</span></span> },
            { key: 'cat', header: 'Kategori', cell: (l) => <Badge tone={CAT[l.category].tone} icon={CAT[l.category].icon}>{CAT[l.category].label}</Badge> },
            { key: 'act', header: 'Aktivitas', cell: (l) => <span className="font-medium">{l.activity}</span> },
            { key: 'det', header: 'Rincian', cell: (l) => <span className="text-[0.8125rem] text-muted">{l.details}</span> },
            { key: 'dev', header: 'Perangkat', cell: (l) => <span className="text-xs text-muted whitespace-nowrap">{l.device}</span> },
          ]} />
      </Panel>
    </>
  );
}

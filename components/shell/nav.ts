import {
  Armchair, Bank, BookOpen, CashRegister, ChartBar, ClipboardText, Gear, House, Package, Receipt, ShieldCheck,
  SquaresFour, Tag, UserCircle, Users, UsersThree, Wallet, Hamburger, ListChecks, type Icon,
} from '@phosphor-icons/react';

export interface NavLink { href: string; label: string; icon: Icon; desc?: string }
export interface NavGroup { label: string; icon: Icon; base: string[]; items: NavLink[] }

export const REPORT_LINKS: NavLink[] = [
  { href: '/reports/sales', label: 'Laporan Penjualan', icon: Receipt },
  { href: '/reports/menu', label: 'Laporan Menu', icon: Hamburger },
  { href: '/reports/stock', label: 'Laporan Bahan Baku', icon: Package },
  { href: '/reports/activity', label: 'Aktivitas Pengguna', icon: ListChecks },
];

export const MASTER_LINKS: NavLink[] = [
  { href: '/menu', label: 'Menu & Resep', icon: BookOpen, desc: 'Daftar menu, harga jual, resep dan HPP' },
  { href: '/stock', label: 'Stok Bahan Baku', icon: Package, desc: 'Bahan dapur, bar dan kemasan' },
  { href: '/tables', label: 'Meja & Layout', icon: Armchair, desc: 'Meja, kapasitas dan reservasi tamu' },
  { href: '/team', label: 'Data Karyawan', icon: UsersThree, desc: 'Biodata dan absensi harian' },
  { href: '/consignment', label: 'Saldo Hannan', icon: Wallet, desc: 'Barang titipan Hannan dan setorannya' },
  { href: '/master/users', label: 'Pengguna & Akun', icon: Users, desc: 'Akun login dan hak akses' },
  { href: '/master/categories', label: 'Kategori Produk', icon: Tag, desc: 'Kategori menu di kasir' },
  { href: '/master/payment-methods', label: 'Metode Pembayaran', icon: Bank, desc: 'Metode bayar yang aktif di kasir' },
];

export const TOP_LINKS = {
  home: { href: '/', label: 'Beranda', icon: House },
  kasir: { href: '/kasir', label: 'Kasir (POS)', icon: CashRegister },
  accounting: { href: '/accounting', label: 'Akuntansi & Kas', icon: ClipboardText },
  profil: { href: '/profil', label: 'Profil Saya', icon: UserCircle },
} satisfies Record<string, NavLink>;

export const GROUPS: NavGroup[] = [
  { label: 'Laporan', icon: ChartBar, base: ['/reports'], items: REPORT_LINKS },
  { label: 'Master & Admin', icon: Gear, base: ['/master', '/menu', '/stock', '/tables', '/team', '/consignment'], items: [{ href: '/master', label: 'Panel admin', icon: SquaresFour }, ...MASTER_LINKS] },
];

export { ShieldCheck };

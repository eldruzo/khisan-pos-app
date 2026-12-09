export type Role = 'master' | 'kasir';

export type IconName =
  | 'ForkKnife' | 'Coffee' | 'Cookie' | 'BowlFood' | 'Hamburger' | 'Pizza' | 'IceCream' | 'Cake'
  | 'Fish' | 'Egg' | 'Carrot' | 'Pepper' | 'Wine' | 'BeerBottle' | 'Orange' | 'Package'
  | 'QrCode' | 'Money' | 'CreditCard' | 'Bank' | 'Wallet' | 'DeviceMobile';

export interface User {
  id: string; username: string; name: string; role: Role;
  passwordHash: string; salt: string; photo?: string;
  lastLoginAt?: string; createdAt: string;
}

export interface Session { userId: string; username: string; name: string; role: Role; loginAt: string }

export interface Category { id: string; name: string; icon: IconName; active: boolean; order: number }

export interface PaymentMethod { id: string; name: string; icon: IconName; feePercent: number; active: boolean }

export type StockCategory = 'Dapur' | 'Bar' | 'Packaging';
export type StockUnit = 'kg' | 'gram' | 'liter' | 'ml' | 'pcs' | 'butir' | 'botol';

export interface StockItem {
  id: string; name: string; category: StockCategory; unit: StockUnit;
  pricePerUnit: number; qty: number; minQty: number; photo?: string;
  createdAt: string; updatedAt: string;
}

export interface RecipeLine { stockId: string; amount: number; unit: StockUnit }

export interface MenuItem {
  id: string; name: string; categoryId: string; price: number;
  recipe: RecipeLine[]; photo?: string; active: boolean; createdAt: string; updatedAt: string;
}

export type TableStatus = 'KOSONG' | 'TERISI' | 'RESERVASI';
export interface Table {
  id: string; name: string; capacity: number; status: TableStatus;
  reservation?: { guestName: string; time: string; note?: string };
}

export type Position = 'Kasir' | 'Dapur' | 'Barista' | 'Pelayan';
export interface Staff {
  id: string; name: string; nik: string; phone: string;
  gender: 'Laki-laki' | 'Perempuan'; position: Position; address?: string; photo?: string;
}

export interface Attendance { id: string; staffId: string; date: string; checkIn?: string; checkOut?: string }

export interface ConsignmentItem {
  id: string; name: string; ownerPrice: number; marginPercent: number;
  stockQty: number; sold: number; photo?: string; createdAt: string;
}

export interface ConsignmentPayout { id: string; amount: number; date: string; note?: string; byUser: string }

export interface SaleItem {
  kind: 'menu' | 'consignment'; refId: string; name: string; qty: number;
  unitPrice: number; finalPrice: number; unitHpp: number; note?: string;
}

export type SaleMode = 'NORMAL' | 'HPP' | 'GRATIS';
export type PaymentStatus = 'LUNAS' | 'BELUM LUNAS';
export type OrderType = 'DINE_IN' | 'TAKEAWAY';

export interface Sale {
  id: string; date: string; customerName: string; orderType: OrderType;
  tableId?: string; tableName: string; items: SaleItem[]; subtotal: number;
  discountType: 'flat' | 'percent'; discountValue: number; discount: number;
  packagingFee: number; total: number; paymentMethodId: string; paymentMethodName: string;
  paymentStatus: PaymentStatus; mode: SaleMode; cashierId: string; cashierName: string;
}

export interface StockMutation {
  id: string; date: string; stockId: string; stockName: string; category: string;
  type: 'MASUK' | 'KELUAR'; qty: number; unit: string; balanceAfter: number;
  source: 'PENJUALAN' | 'RESTOCK' | 'PENYESUAIAN';
  note: string; saleId?: string; menuName?: string; byUser: string;
}

export interface AccountingEntry {
  id: string; date: string; type: 'MASUK' | 'KELUAR'; category: string;
  amount: number; note?: string; byUser: string; createdAt: string;
}

export type LogCategory = 'LOGIN' | 'LOGOUT' | 'TRANSAKSI' | 'STOK' | 'MENU' | 'SISTEM';
export interface ActivityLog {
  id: string; timestamp: string; userId: string; userName: string; role: Role;
  category: LogCategory; activity: string; details: string; device: string;
}

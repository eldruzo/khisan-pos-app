import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  AccountingEntry, ActivityLog, Attendance, Category, ConsignmentItem, ConsignmentPayout, MenuItem,
  PaymentMethod, Sale, Session, Staff, StockItem, StockMutation, Table, User,
} from '../types';
import { createCollection, registeredStores } from './createCollection';
import { jsonStorage } from './storage';

export const useUsers = createCollection<User>('users');
export const useCategories = createCollection<Category>('categories');
export const usePaymentMethods = createCollection<PaymentMethod>('paymentMethods');
export const useStocks = createCollection<StockItem>('stocks');
export const useMenus = createCollection<MenuItem>('menus');
export const useTables = createCollection<Table>('tables');
export const useStaff = createCollection<Staff>('staff');
export const useAttendance = createCollection<Attendance>('attendance');
export const useConsignment = createCollection<ConsignmentItem>('consignmentItems');
export const usePayouts = createCollection<ConsignmentPayout>('consignmentPayouts');
export const useSales = createCollection<Sale>('salesHistory', { limit: 500 });
export const useMutations = createCollection<StockMutation>('stockMutations');
export const useAccounting = createCollection<AccountingEntry>('accountingEntries');
export const useLogs = createCollection<ActivityLog>('activityLogs', { limit: 500 });

interface SessionState { session: Session | null; setSession: (s: Session | null) => void }
export const useSession = create<SessionState>()(
  persist((set) => ({ session: null, setSession: (session) => set({ session }) }), {
    name: 'khisan.session', storage: jsonStorage, version: 1, skipHydration: true,
    partialize: (s) => ({ session: s.session }) as SessionState,
  }),
);
registeredStores.push({ key: 'khisan.session', rehydrate: () => useSession.persist.rehydrate() });

export type ThemePref = 'system' | 'light' | 'dark';
interface PrefState { theme: ThemePref; setTheme: (t: ThemePref) => void }
export const usePrefs = create<PrefState>()(
  persist((set) => ({ theme: 'system', setTheme: (theme) => set({ theme }) }), {
    name: 'khisan.prefs', storage: jsonStorage, version: 1, skipHydration: true,
    partialize: (s) => ({ theme: s.theme }) as PrefState,
  }),
);
registeredStores.push({ key: 'khisan.prefs', rehydrate: () => usePrefs.persist.rehydrate() });

export { registeredStores };

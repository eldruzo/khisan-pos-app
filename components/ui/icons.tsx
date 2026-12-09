'use client';
import {
  Bank, BeerBottle, BowlFood, Cake, Carrot, Coffee, Cookie, CreditCard, DeviceMobile, Egg, Fish, ForkKnife,
  Hamburger, IceCream, Money, Orange, Package, Pepper, Pizza, QrCode, Wallet, Wine, type Icon,
} from '@phosphor-icons/react';
import type { IconName } from '@/lib/types';
import { cn } from './cn';

export const ICONS: Record<IconName, Icon> = {
  ForkKnife, Coffee, Cookie, BowlFood, Hamburger, Pizza, IceCream, Cake, Fish, Egg, Carrot, Pepper, Wine, BeerBottle, Orange, Package,
  QrCode, Money, CreditCard, Bank, Wallet, DeviceMobile,
};

export const FOOD_ICONS: IconName[] = ['ForkKnife', 'BowlFood', 'Hamburger', 'Pizza', 'Fish', 'Egg', 'Carrot', 'Pepper', 'Coffee', 'Wine', 'BeerBottle', 'Orange', 'IceCream', 'Cake', 'Cookie', 'Package'];
export const PAY_ICONS: IconName[] = ['QrCode', 'Money', 'CreditCard', 'Bank', 'Wallet', 'DeviceMobile'];

export function AppIcon({ name, size = 20, className, weight }: { name: IconName; size?: number; className?: string; weight?: 'regular' | 'fill' | 'bold' }) {
  const I = ICONS[name] ?? ForkKnife;
  return <I size={size} className={className} weight={weight} />;
}

export function IconPicker({ value, onChange, options }: { value: IconName; onChange: (v: IconName) => void; options: IconName[] }) {
  return (
    <div role="radiogroup" aria-label="Pilih ikon" className="grid grid-cols-8 gap-1.5">
      {options.map((n) => (
        <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={n} onClick={() => onChange(n)}
          className={cn('flex h-10 items-center justify-center rounded-[var(--radius-ctl)] border transition-colors cursor-pointer',
            value === n ? 'border-accent bg-accent-soft text-accent-ink' : 'border-line text-muted hover:bg-surface-2 hover:text-ink')}>
          <AppIcon name={n} size={20} />
        </button>
      ))}
    </div>
  );
}

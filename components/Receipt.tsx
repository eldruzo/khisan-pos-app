'use client';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Printer } from '@phosphor-icons/react';
import type { Sale } from '@/lib/types';
import { rupiah, tanggalJam } from '@/lib/format';
import { saleHpp } from '@/lib/domain/accounting';
import { Dialog } from './ui/Overlay';
import { Button } from './ui/Button';
import { PayBadge, Badge } from './ui/misc';

function ReceiptBody({ sale, showHpp, print }: { sale: Sale; showHpp: boolean; print?: boolean }) {
  const row = 'flex justify-between gap-3';
  const muted = print ? '' : 'text-muted';
  return (
    <div className={print ? 'receipt-print' : 'text-sm'}>
      <div className="text-center">
        <p className="text-base font-bold">RESTO KHISAN</p>
        <p className={`text-xs ${muted}`}>Nota transaksi</p>
      </div>
      <div className={`mt-3 border-t border-dashed ${print ? 'border-black' : 'border-line-strong'} pt-2 text-xs`}>
        <div className={row}><span className={muted}>No.</span><span className="num font-semibold">{sale.id}</span></div>
        <div className={row}><span className={muted}>Waktu</span><span className="num">{tanggalJam(sale.date)}</span></div>
        <div className={row}><span className={muted}>Customer</span><span>{sale.customerName}</span></div>
        <div className={row}><span className={muted}>Kasir</span><span>{sale.cashierName}</span></div>
        <div className={row}><span className={muted}>Layanan</span><span>{sale.orderType === 'DINE_IN' ? `Dine-in · ${sale.tableName}` : 'Take-away'}</span></div>
        <div className={row}><span className={muted}>Pembayaran</span><span>{sale.paymentMethodName}</span></div>
        <div className={`${row} items-center`}><span className={muted}>Status</span>{print ? <span>{sale.paymentStatus === 'LUNAS' ? 'Lunas' : 'Belum lunas'}</span> : <PayBadge status={sale.paymentStatus} />}</div>
        {sale.mode !== 'NORMAL' && <div className={row}><span className={muted}>Mode</span>{print ? <span>{sale.mode === 'HPP' ? 'Harga HPP' : 'Gratis'}</span> : <Badge tone="accent">{sale.mode === 'HPP' ? 'Harga HPP' : 'Gratis'}</Badge>}</div>}
      </div>
      <ul className={`mt-2 border-t border-dashed ${print ? 'border-black' : 'border-line-strong'} pt-2 space-y-1.5`}>
        {sale.items.map((it, i) => (
          <li key={i}>
            <div className={row}><span className="font-semibold">{it.name}</span><span className="num font-semibold">{rupiah(it.finalPrice * it.qty)}</span></div>
            <p className={`num text-xs ${muted}`}>{it.qty} × {rupiah(it.finalPrice)}</p>
            {it.note && <p className={`text-xs italic ${muted}`}>Catatan: {it.note}</p>}
          </li>
        ))}
      </ul>
      <div className={`mt-2 border-t border-dashed ${print ? 'border-black' : 'border-line-strong'} pt-2 space-y-1 text-xs`}>
        <div className={row}><span>Subtotal</span><span className="num">{rupiah(sale.subtotal)}</span></div>
        {sale.discount > 0 && <div className={row}><span>Diskon{sale.discountType === 'percent' ? ` ${sale.discountValue}%` : ''}</span><span className="num">- {rupiah(sale.discount)}</span></div>}
        {sale.packagingFee > 0 && <div className={row}><span>Biaya box (take-away)</span><span className="num">{rupiah(sale.packagingFee)}</span></div>}
        <div className={`${row} pt-1 text-base font-bold`}><span>TOTAL</span><span className="num">{rupiah(sale.total)}</span></div>
        {showHpp && !print && <div className={`${row} text-out font-semibold`}><span>HPP struk ini</span><span className="num">{rupiah(saleHpp(sale))}</span></div>}
      </div>
      <p className={`mt-3 text-center text-xs ${muted}`}>Terima kasih sudah makan di Resto Khisan</p>
    </div>
  );
}

export function printReceipt() {
  const style = document.createElement('style');
  style.id = 'receipt-page';
  const body = '#receipt-print-root { width: 58mm; padding: 3mm; font-size: 11px; color: #000; box-sizing: border-box; } #receipt-print-root .text-base { font-size: 13px; } #receipt-print-root .text-xs { font-size: 10px; }';
  style.textContent = body;
  document.head.appendChild(style);
  // `size: 58mm auto` is invalid CSS (browsers drop it), so measure the receipt and give an explicit roll length.
  const root = document.getElementById('receipt-print-root');
  let heightMm = 200;
  if (root) {
    const prev = root.getAttribute('style');
    root.setAttribute('style', 'display:block;position:absolute;left:-10000px;top:0;visibility:hidden');
    heightMm = Math.ceil((root.scrollHeight * 25.4) / 96) + 6;
    if (prev === null) root.removeAttribute('style'); else root.setAttribute('style', prev);
  }
  style.textContent = `@page { size: 58mm ${heightMm}mm; margin: 0; } ${body}`;
  document.body.classList.add('printing-receipt');
  const done = () => {
    document.body.classList.remove('printing-receipt');
    style.remove();
    window.removeEventListener('afterprint', done);
  };
  window.addEventListener('afterprint', done);
  window.print();
  setTimeout(done, 1500);
}

function PrintPortal({ sale }: { sale: Sale }) {
  const [el, setEl] = useState<HTMLElement | null>(null);
  useEffect(() => {
    let root = document.getElementById('receipt-print-root');
    if (!root) { root = document.createElement('div'); root.id = 'receipt-print-root'; document.body.appendChild(root); }
    setEl(root);
  }, []);
  return el ? createPortal(<ReceiptBody sale={sale} showHpp={false} print />, el) : null;
}

export function ReceiptDialog({ sale, onClose, showHpp }: { sale: Sale | null; onClose: () => void; showHpp: boolean }) {
  return (
    <>
      <Dialog open={!!sale} onClose={onClose} title="Struk transaksi" size="sm"
        footer={<>
          <Button onClick={onClose}>Tutup</Button>
          <Button variant="primary" icon={<Printer size={18} />} onClick={printReceipt}>Cetak struk</Button>
        </>}>
        {sale && <ReceiptBody sale={sale} showHpp={showHpp} />}
      </Dialog>
      {sale && <PrintPortal sale={sale} />}
    </>
  );
}

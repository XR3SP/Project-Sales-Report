import React from 'react';
import { SalesEntry } from '../types/sales';
import { AppSettings } from '../types/settings';
import { formatRupiah } from '../utils/salesStorage';
import { resolvePaymentLabel } from '../utils/settingsStorage';

interface PaymentSummaryProps {
  entries: SalesEntry[];
  settings: AppSettings;
}

interface MethodTotal {
  key: string;
  label: string;
  group: 'Cash' | 'Voucher' | 'Card';
  amount: number;
  count: number;
}

export const PaymentSummary: React.FC<PaymentSummaryProps> = ({ entries, settings }) => {
  const cashTotal = entries.reduce((sum, e) => sum + e.summary.cash, 0);
  const cashCount = entries.filter((e) => e.summary.cash > 0).length;

  const voucherMap = new Map<string, { label: string; amount: number; count: number }>();
  const cardMap = new Map<string, { label: string; amount: number; count: number }>();

  for (const entry of entries) {
    for (const v of entry.vouchers) {
      if (v.amount <= 0) continue;
      const label = resolvePaymentLabel(v.method, v.customLabel, settings, 'voucher');
      const prev = voucherMap.get(label) ?? { label, amount: 0, count: 0 };
      voucherMap.set(label, { label, amount: prev.amount + v.amount, count: prev.count + 1 });
    }
    for (const c of entry.cards) {
      if (c.amount <= 0) continue;
      const label = resolvePaymentLabel(c.method, c.customLabel, settings, 'card');
      const prev = cardMap.get(label) ?? { label, amount: 0, count: 0 };
      cardMap.set(label, { label, amount: prev.amount + c.amount, count: prev.count + 1 });
    }
  }

  const rows: MethodTotal[] = [];
  if (cashTotal > 0) {
    rows.push({
      key: 'cash',
      label: settings.summary.cash,
      group: 'Cash',
      amount: cashTotal,
      count: cashCount,
    });
  }
  voucherMap.forEach((val, key) => {
    rows.push({ key: `v-${key}`, label: val.label, group: 'Voucher', amount: val.amount, count: val.count });
  });
  cardMap.forEach((val, key) => {
    rows.push({ key: `c-${key}`, label: val.label, group: 'Card', amount: val.amount, count: val.count });
  });

  rows.sort((a, b) => b.amount - a.amount);

  const grandTotal = rows.reduce((sum, r) => sum + r.amount, 0);
  const totalVoucher = entries.reduce((sum, e) => sum + e.totalVoucher, 0);
  const totalCard = entries.reduce((sum, e) => sum + e.totalCard, 0);

  return (
    <section
      id="ringkasan"
      aria-labelledby="summary-heading"
      className="bg-white border border-slate-200 rounded-xl p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <h2 id="summary-heading" className="text-lg font-semibold tracking-tight text-slate-900">
            Rekap Metode Pembayaran
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Gabungan Cash, Voucher, dan Card dari {entries.length} laporan yang ditampilkan.
          </p>
        </div>
        <span className="text-sm font-mono font-semibold tabular-nums text-slate-900 whitespace-nowrap shrink-0">
          {formatRupiah(grandTotal)}
        </span>
      </div>

      {/* Group totals strip */}
      <div className="mt-4 grid grid-cols-3 divide-x divide-slate-200 border border-slate-200 rounded-lg bg-slate-50">
        <div className="p-3">
          <p className="text-[11px] font-medium text-slate-500">{settings.summary.cash}</p>
          <p className="mt-0.5 text-sm font-mono font-semibold tabular-nums text-slate-900 truncate">
            {formatRupiah(cashTotal)}
          </p>
        </div>
        <div className="p-3">
          <p className="text-[11px] font-medium text-slate-500">{settings.payments.voucherHeader}</p>
          <p className="mt-0.5 text-sm font-mono font-semibold tabular-nums text-slate-900 truncate">
            {formatRupiah(totalVoucher)}
          </p>
        </div>
        <div className="p-3">
          <p className="text-[11px] font-medium text-slate-500">{settings.payments.cardHeader}</p>
          <p className="mt-0.5 text-sm font-mono font-semibold tabular-nums text-slate-900 truncate">
            {formatRupiah(totalCard)}
          </p>
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="pt-5 text-sm text-slate-500">
          Rincian nominal per metode pembayaran akan muncul setelah laporan disimpan.
        </p>
      ) : (
        <ul className="mt-5 space-y-3.5">
          {rows.map((item) => {
            const percentage = grandTotal > 0 ? (item.amount / grandTotal) * 100 : 0;
            const barClass =
              item.group === 'Voucher'
                ? 'fill-rose-400'
                : item.group === 'Card'
                  ? 'fill-sky-500'
                  : 'fill-teal-700';

            return (
              <li key={item.key}>
                <div className="flex items-baseline justify-between gap-4 text-sm">
                  <div className="min-w-0 flex items-center gap-2">
                    <span className="font-medium text-slate-800 truncate">{item.label}</span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="text-xs text-slate-500 whitespace-nowrap">
                      {item.group}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="text-xs text-slate-500 tabular-nums whitespace-nowrap">
                      {item.count}x
                    </span>
                  </div>
                  <div className="flex items-baseline gap-3 shrink-0 font-mono tabular-nums">
                    <span className="text-xs text-slate-500">{percentage.toFixed(1)}%</span>
                    <span className="text-sm font-medium text-slate-900">
                      {formatRupiah(item.amount)}
                    </span>
                  </div>
                </div>
                <div
                  className="mt-1.5 h-2 w-full bg-slate-100 rounded-full overflow-hidden"
                  role="progressbar"
                  aria-label={`Persentase ${item.label}`}
                  aria-valuenow={Math.round(percentage)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <svg
                    className="block w-full h-full"
                    viewBox="0 0 100 8"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <rect
                      x="0"
                      y="0"
                      width={percentage > 0 ? Math.max(percentage, 1.5) : 0}
                      height="8"
                      rx="4"
                      className={barClass}
                    />
                  </svg>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};

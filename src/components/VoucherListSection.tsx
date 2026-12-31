import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { VoucherRow } from '../types/sales';
import { AppSettings } from '../types/settings';
import {
  formatDigitsWithDots,
  formatRupiah,
  generateId,
  sanitizeDigits,
} from '../utils/salesStorage';

interface VoucherListSectionProps {
  rows: VoucherRow[];
  onChange: (next: VoucherRow[]) => void;
  settings: AppSettings;
}

export const VoucherListSection: React.FC<VoucherListSectionProps> = ({
  rows,
  onChange,
  settings,
}) => {
  const totalVoucher = rows.reduce((sum, row) => sum + row.amount, 0);
  const pSet = settings.payments;

  const handleAddRow = () => {
    const defaultMethod = pSet.voucherOptions[0]?.id || 'LAINNYA';
    onChange([
      ...rows,
      {
        id: generateId('v'),
        method: defaultMethod,
        customLabel: '',
        amount: 0,
      },
    ]);
  };

  const handleUpdateRow = (id: string, patch: Partial<VoucherRow>) => {
    onChange(rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  };

  const handleRemoveRow = (id: string) => {
    onChange(rows.filter((row) => row.id !== id));
  };

  return (
    <div className="flex flex-col">
      <div className="rounded-lg overflow-hidden border border-slate-900">
        <div className="py-2 px-3 text-center text-xs font-semibold tracking-wide bg-[#f5a3a3] text-slate-950 border-b border-slate-900">
          {pSet.voucherHeader}
        </div>

        <div className="divide-y divide-slate-300 bg-white">
          {rows.length === 0 ? (
            <div className="py-5 px-3 text-center text-xs text-slate-500">
              Belum ada baris voucher. Klik tambah baris di bawah.
            </div>
          ) : (
            rows.map((row, index) => {
              const hasCurrentOption =
                row.method === 'LAINNYA' ||
                pSet.voucherOptions.some((opt) => opt.id === row.method);

              return (
                <div key={row.id} className="p-2 flex flex-col gap-1.5 hover:bg-slate-50/70">
                  <div className="flex items-center gap-2">
                    <select
                      aria-label={`Metode voucher baris ${index + 1}`}
                      value={row.method}
                      onChange={(e) =>
                        handleUpdateRow(row.id, {
                          method: e.target.value,
                          customLabel: e.target.value === 'LAINNYA' ? row.customLabel : '',
                        })
                      }
                      className="w-[46%] min-w-[125px] h-9 px-2 text-xs font-medium text-slate-900 bg-slate-50 border border-slate-300 rounded-md cursor-pointer focus:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                    >
                      {!hasCurrentOption && <option value={row.method}>{row.method}</option>}
                      {pSet.voucherOptions.map((option) => (
                        <option key={option.id} value={option.id}>
                          {option.label}
                        </option>
                      ))}
                      <option value="LAINNYA">{pSet.otherLabel || 'LAINNYA'}</option>
                    </select>

                    <div className="relative flex-1 min-w-0">
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-2 text-[11px] font-medium text-slate-500"
                      >
                        Rp
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        aria-label={`Nominal voucher baris ${index + 1}`}
                        value={row.amount > 0 ? formatDigitsWithDots(String(row.amount)) : ''}
                        placeholder="0"
                        onChange={(e) => {
                          const digits = sanitizeDigits(e.target.value).slice(0, 12);
                          handleUpdateRow(row.id, { amount: digits ? Number(digits) : 0 });
                        }}
                        className="w-full h-9 pl-7 pr-2 text-right text-sm font-mono font-medium tabular-nums text-slate-900 bg-white border border-slate-300 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemoveRow(row.id)}
                      aria-label={`Hapus baris voucher ${index + 1}`}
                      title="Hapus baris"
                      className="h-9 w-8 inline-flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  {row.method === 'LAINNYA' && (
                    <input
                      type="text"
                      maxLength={60}
                      value={row.customLabel}
                      placeholder="Nama voucher lainnya..."
                      aria-label={`Nama voucher kustom baris ${index + 1}`}
                      onChange={(e) => handleUpdateRow(row.id, { customLabel: e.target.value })}
                      className="w-full h-8 px-2.5 text-xs text-slate-900 bg-white border border-slate-300 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                    />
                  )}
                </div>
              );
            })
          )}
        </div>

        <div className="p-2 border-t border-slate-200 bg-slate-50">
          <button
            type="button"
            onClick={handleAddRow}
            className="w-full h-9 px-3 inline-flex items-center justify-center gap-1.5 text-xs font-medium text-slate-700 bg-white border border-dashed border-slate-400 hover:border-slate-700 hover:text-slate-950 rounded-md transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Tambah Baris Voucher
          </button>
        </div>

        <div className="py-2.5 px-3 flex items-center justify-between gap-2 bg-rose-50 border-t border-slate-900">
          <span className="text-xs font-semibold tracking-wide text-slate-950">
            {pSet.voucherTotalLabel}
          </span>
          <span className="text-sm font-mono font-semibold tabular-nums text-slate-950">
            {formatRupiah(totalVoucher)}
          </span>
        </div>
      </div>
    </div>
  );
};

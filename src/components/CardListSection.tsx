import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { CardRow } from '../types/sales';
import { AppSettings } from '../types/settings';
import {
  formatDigitsWithDots,
  formatRupiah,
  generateId,
  sanitizeDigits,
} from '../utils/salesStorage';
import { isCardBankMethod, isCardFoodMethod } from '../utils/settingsStorage';

interface CardListSectionProps {
  rows: CardRow[];
  onChange: (next: CardRow[]) => void;
  settings: AppSettings;
}

export const CardListSection: React.FC<CardListSectionProps> = ({
  rows,
  onChange,
  settings,
}) => {
  const totalCard = rows.reduce((sum, row) => sum + row.amount, 0);
  const pSet = settings.payments;

  const handleAddRow = () => {
    const defaultMethod =
      pSet.cardBankOptions[0]?.id || pSet.cardFoodOptions[0]?.id || 'LAINNYA';
    onChange([
      ...rows,
      {
        id: generateId('c'),
        method: defaultMethod,
        customLabel: '',
        amount: 0,
        extra: '',
      },
    ]);
  };

  const handleUpdateRow = (id: string, patch: Partial<CardRow>) => {
    onChange(rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  };

  const handleRemoveRow = (id: string) => {
    onChange(rows.filter((row) => row.id !== id));
  };

  return (
    <div className="flex flex-col">
      <div className="rounded-lg overflow-hidden border border-slate-900">
        <div className="py-2 px-3 text-center text-xs font-semibold tracking-wide bg-[#fae184] text-slate-950 border-b border-slate-900">
          {pSet.cardHeader}
        </div>

        <div className="divide-y divide-slate-300 bg-white">
          {rows.length === 0 ? (
            <div className="py-5 px-3 text-center text-xs text-slate-500">
              Belum ada baris card. Klik tambah baris di bawah.
            </div>
          ) : (
            rows.map((row, index) => {
              const isFood = isCardFoodMethod(row.method, settings);
              const isBank = isCardBankMethod(row.method, settings);
              const hasCurrentOption = row.method === 'LAINNYA' || isFood || isBank;
              const rowBgClass = isFood
                ? 'bg-[#fef9c3]/75 hover:bg-[#fef08a]/65'
                : isBank
                  ? 'bg-[#e0f2fe]/75 hover:bg-[#bae6fd]/60'
                  : 'bg-white hover:bg-slate-50';
              const selectAccentClass = isFood
                ? 'bg-[#fde047] border-yellow-600/40 text-slate-950'
                : isBank
                  ? 'bg-[#38bdf8] border-sky-700/30 text-slate-950'
                  : 'bg-slate-100 border-slate-300 text-slate-900';

              return (
                <div
                  key={row.id}
                  className={`p-2 flex flex-col gap-1.5 transition-colors ${rowBgClass}`}
                >
                  <div className="flex items-center gap-2">
                    <select
                      aria-label={`Metode card baris ${index + 1}`}
                      value={row.method}
                      onChange={(e) => {
                        const nextMethod = e.target.value;
                        handleUpdateRow(row.id, {
                          method: nextMethod,
                          customLabel: nextMethod === 'LAINNYA' ? row.customLabel : '',
                          extra: isCardFoodMethod(nextMethod, settings) ? row.extra : '',
                        });
                      }}
                      className={`w-[34%] min-w-[116px] h-9 px-2 text-xs font-semibold border rounded-md cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${selectAccentClass}`}
                    >
                      {!hasCurrentOption && <option value={row.method}>{row.method}</option>}
                      {pSet.cardBankOptions.length > 0 && (
                        <optgroup label={pSet.cardBankGroupLabel || 'Bank & E-Wallet'}>
                          {pSet.cardBankOptions.map((option) => (
                            <option key={option.id} value={option.id}>
                              {option.label}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {pSet.cardFoodOptions.length > 0 && (
                        <optgroup label={pSet.cardFoodGroupLabel || 'Online Food'}>
                          {pSet.cardFoodOptions.map((option) => (
                            <option key={option.id} value={option.id}>
                              {option.label}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      <optgroup label="Lainnya">
                        <option value="LAINNYA">{pSet.otherLabel || 'LAINNYA'}</option>
                      </optgroup>
                    </select>

                    {isFood ? (
                      <div className="flex-1 min-w-0 grid grid-cols-5 gap-1.5">
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={12}
                          aria-label={`Jumlah order ${row.method} baris ${index + 1}`}
                          value={row.extra}
                          placeholder="Jml Order"
                          onChange={(e) => handleUpdateRow(row.id, { extra: e.target.value })}
                          className="col-span-2 w-full h-9 px-2 text-center text-xs font-mono tabular-nums text-slate-900 placeholder:text-slate-400 bg-white border border-yellow-600/30 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                        />
                        <div className="col-span-3 relative">
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-2 text-[11px] font-medium text-slate-500"
                          >
                            Rp
                          </span>
                          <input
                            type="text"
                            inputMode="numeric"
                            aria-label={`Nominal ${row.method} baris ${index + 1}`}
                            value={row.amount > 0 ? formatDigitsWithDots(String(row.amount)) : ''}
                            placeholder="0"
                            onChange={(e) => {
                              const digits = sanitizeDigits(e.target.value).slice(0, 12);
                              handleUpdateRow(row.id, { amount: digits ? Number(digits) : 0 });
                            }}
                            className="w-full h-9 pl-7 pr-2 text-right text-sm font-mono font-medium tabular-nums text-slate-900 bg-white border border-yellow-600/30 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                          />
                        </div>
                      </div>
                    ) : (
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
                          aria-label={`Nominal ${row.method} baris ${index + 1}`}
                          value={row.amount > 0 ? formatDigitsWithDots(String(row.amount)) : ''}
                          placeholder="0"
                          onChange={(e) => {
                            const digits = sanitizeDigits(e.target.value).slice(0, 12);
                            handleUpdateRow(row.id, { amount: digits ? Number(digits) : 0 });
                          }}
                          className="w-full h-9 pl-7 pr-2 text-right text-sm font-mono font-medium tabular-nums text-slate-900 bg-white border border-slate-300 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                        />
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => handleRemoveRow(row.id)}
                      aria-label={`Hapus baris card ${index + 1}`}
                      title="Hapus baris"
                      className="h-9 w-8 inline-flex items-center justify-center text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  {row.method === 'LAINNYA' && (
                    <input
                      type="text"
                      maxLength={60}
                      value={row.customLabel}
                      placeholder="Nama bank / pembayaran lainnya..."
                      aria-label={`Nama card kustom baris ${index + 1}`}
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
            Tambah Baris Card
          </button>
        </div>

        <div className="py-2.5 px-3 flex items-center justify-between gap-2 bg-amber-50 border-t border-slate-900">
          <span className="text-xs font-semibold tracking-wide text-slate-950">
            {pSet.cardTotalLabel}
          </span>
          <span className="text-sm font-mono font-semibold tabular-nums text-slate-950">
            {formatRupiah(totalCard)}
          </span>
        </div>
      </div>
      {pSet.cardFoodOptions.length > 0 && (
        <p className="mt-1.5 text-xs text-slate-500">
          Baris {pSet.cardFoodGroupLabel || 'Online Food'} ({pSet.cardFoodOptions.map((o) => o.label).join(', ')}): jumlah
          orderan di depan, nominal di belakang.
        </p>
      )}
    </div>
  );
};
